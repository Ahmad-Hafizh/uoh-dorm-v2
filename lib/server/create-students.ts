import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { conflict } from "@/lib/server/http";
import { resolveProgramRefs } from "@/lib/server/programs";
import { studentInclude, type CreateStudentInput } from "@/lib/server/students";
import { formatUniversityId } from "@/lib/university-id";

/**
 * Creates student accounts together with their profiles, all-or-nothing.
 *
 * Each student is written in one Prisma transaction: `user` (universityId = login username, role
 * STUDENT), its `account` (Better Auth "credential" provider with the password hashed by Better
 * Auth's own hasher, so sign-in verifies it normally), `student`, and its documents. These are the
 * rows Better Auth's admin createUser would write, minus the second round trip that could leave
 * an account without a profile.
 *
 * Bypasses Better Auth's API, so callers must check permissions themselves (requireRole).
 * Bypasses Better Auth's databaseHooks too (none are configured).
 */
export async function createStudents(inputs: CreateStudentInput[]) {
  await assertUnique(inputs);
  const programIds = await resolveProgramRefs(inputs.map((i) => i.program));

  const ctx = await auth.$context;
  const newId = (model: "user" | "account") => ctx.generateId({ model }) || crypto.randomUUID();

  // Hashing is deliberately slow; do it before the transaction so it can't hit the timeout.
  const hashes = await Promise.all(inputs.map((i) => ctx.password.hash(i.account.password)));

  return prisma.$transaction(
    inputs.map(({ account, profile, name }, i) => {
      const userId = newId("user");
      return prisma.student.create({
        data: {
          ...profile,
          ...(programIds[i] ? { program: { connect: { id: programIds[i] } } } : {}),
          user: {
            create: {
              id: userId,
              universityId: account.universityId,
              email: account.email,
              name,
              role: "STUDENT",
              accounts: {
                create: {
                  id: newId("account"),
                  accountId: userId,
                  providerId: "credential",
                  password: hashes[i],
                },
              },
            },
          },
        },
        include: studentInclude,
      });
    }),
  );
}

/**
 * Rejects duplicate university IDs, emails and passport / residency numbers, within the batch and
 * against existing records, so the common failures are reported clearly before anything is
 * written. The unique indexes still
 * guard against races (P2002 is mapped to 409 by lib/server/http).
 */
async function assertUnique(inputs: CreateStudentInput[]) {
  const universityIds = inputs.map((i) => i.account.universityId);
  const emails = inputs.flatMap((i) => (i.account.email ? [i.account.email] : []));

  const dupId = universityIds.find((u, i) => universityIds.indexOf(u) !== i);
  if (dupId) throw conflict(`University ID ${formatUniversityId(dupId)} appears more than once`);
  const dupEmail = emails.find((e, i) => emails.indexOf(e) !== i);
  if (dupEmail) throw conflict(`Email ${dupEmail} appears more than once`);

  const taken = await prisma.user.findMany({
    where: { OR: [{ universityId: { in: universityIds } }, { email: { in: emails } }] },
    select: { universityId: true, email: true },
  });
  const takenId = taken.find((t) => t.universityId && universityIds.includes(t.universityId));
  if (takenId) {
    throw conflict(`University ID ${formatUniversityId(takenId.universityId)} already exists`);
  }
  const takenEmail = taken.find((t) => t.email && emails.includes(t.email));
  if (takenEmail) throw conflict(`Email ${takenEmail.email} already exists`);

  for (const type of ["PASSPORT", "RESIDENCY"] as const) {
    const label = type === "PASSPORT" ? "Passport number" : "Residency number";
    const numbers = inputs.flatMap((i) =>
      i.profile.documents.create.flatMap((d) => (d.type === type && d.number ? [d.number] : [])),
    );
    const dup = numbers.find((n, i) => numbers.indexOf(n) !== i);
    if (dup) throw conflict(`${label} ${dup} appears more than once`);
    const existing = await prisma.studentDocument.findFirst({
      where: { type, number: { in: numbers } },
      select: { number: true },
    });
    if (existing) throw conflict(`${label} ${existing.number} already exists`);
  }
}
