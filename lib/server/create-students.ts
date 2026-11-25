import { z } from "zod";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { conflict, HttpError } from "@/lib/server/http";
import {
  parseCreateStudent,
  studentInclude,
  type CreateStudentInput,
} from "@/lib/server/students";
import { formatUniversityId } from "@/lib/university-id";

/**
 * Student account creation (single and bulk).
 *
 * Each student is written in one Prisma transaction: `user` (universityId = login username, role
 * STUDENT, mustChangePassword), its `account` (Better Auth "credential" provider with the password
 * hashed by Better Auth's own hasher, so sign-in verifies it normally), `student`, and its
 * passport/residency documents. These are the rows Better Auth's admin createUser would write,
 * minus the second round trip that could leave an account without a profile.
 *
 * Bypasses Better Auth's API, so callers must check permissions themselves (requireRole).
 * Bypasses Better Auth's databaseHooks too (none are configured).
 */

/** Largest bulk upload accepted in one request (bounded to prevent scrypt CPU/libuv starvation). */
export const MAX_BULK_ROWS = 200;
const HASH_CONCURRENCY = 4;

/** Creates one or more students all-or-nothing; any conflict rejects the request (409). */
export async function createStudents(inputs: CreateStudentInput[]) {
  const conflicts = await findConflicts(inputs);
  const first = conflicts.find((c) => c.length);
  if (first) throw conflict(first[0]);
  return insertStudents(inputs);
}

export type BulkSkipped = {
  row: number;
  universityId: string | null;
  reasons: string[];
};

/**
 * Bulk upload: validates every row, skips the ones that are incomplete, invalid or conflicting
 * (duplicate within the file or already registered), and creates the rest in one transaction.
 * `row` is the 1-based position in `rows`.
 */
export async function createStudentsBulk(rows: unknown[]) {
  if (rows.length > MAX_BULK_ROWS) {
    throw new HttpError(
      413,
      `At most ${MAX_BULK_ROWS} rows per upload; split the file`,
    );
  }
  const skipped: BulkSkipped[] = [];
  const parsed: { row: number; input: CreateStudentInput }[] = [];

  rows.forEach((raw, i) => {
    const row = i + 1;
    const body =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : null;
    if (!body) {
      skipped.push({ row, universityId: null, reasons: ["not an object"] });
      return;
    }
    try {
      parsed.push({ row, input: parseCreateStudent(body) });
    } catch (e) {
      const reasons =
        e instanceof z.ZodError
          ? e.issues.map(
              (iss) => `${iss.path.join(".") || "row"}: ${iss.message}`,
            )
          : [e instanceof Error ? e.message : "invalid row"];
      skipped.push({ row, universityId: rawUniversityId(body), reasons });
    }
  });

  const conflicts = await findConflicts(parsed.map((p) => p.input));
  const valid: typeof parsed = [];
  parsed.forEach((p, i) => {
    if (conflicts[i].length) {
      skipped.push({
        row: p.row,
        universityId: formatUniversityId(p.input.account.universityId),
        reasons: conflicts[i],
      });
    } else {
      valid.push(p);
    }
  });

  const created = valid.length
    ? await insertStudents(valid.map((v) => v.input))
    : [];
  const credentials = valid
    .filter((v) => v.input.account.passwordIsDefault)
    .map((v) => ({
      universityId: formatUniversityId(v.input.account.universityId),
      initialPassword: v.input.account.password,
    }));
  skipped.sort((a, b) => a.row - b.row);
  return { created, skipped, credentials };
}

function rawUniversityId(body: Record<string, unknown>) {
  const v = body.universityId ?? body.university_id;
  return typeof v === "string" || typeof v === "number" ? String(v) : null;
}

async function insertStudents(inputs: CreateStudentInput[]) {
  const ctx = await auth.$context;
  const newId = (model: "user" | "account") =>
    ctx.generateId({ model }) || crypto.randomUUID();

  // Bounded-concurrency scrypt hashing avoids saturating the shared Node.js libuv thread pool.
  const hashes = new Array<string>(inputs.length);
  let nextIdx = 0;
  const worker = async () => {
    while (nextIdx < inputs.length) {
      const idx = nextIdx++;
      hashes[idx] = await ctx.password.hash(inputs[idx].account.password);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(HASH_CONCURRENCY, inputs.length) }, () => worker()),
  );

  return prisma.$transaction(
    inputs.map(({ account, profile, name }, i) => {
      const userId = newId("user");
      return prisma.student.create({
        data: {
          ...profile,
          user: {
            create: {
              id: userId,
              universityId: account.universityId,
              email: account.email,
              name,
              role: "STUDENT",
              mustChangePassword: true,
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
 * For each input, the reasons it can't be created: a university ID, passport number or residency
 * number that repeats an earlier input of the same batch, or that is already registered. The
 * unique indexes still guard against races (P2002 → 409 in lib/server/http).
 */
async function findConflicts(
  inputs: CreateStudentInput[],
): Promise<string[][]> {
  const reasons: string[][] = inputs.map(() => []);
  if (!inputs.length) return reasons;
  const ids = inputs.map((i) => i.account.universityId);
  const emails = inputs.map((i) => i.account.email);
  const passports = inputs.map((i) => i.docNumbers.passport);
  const residencies = inputs.map((i) => i.docNumbers.residency);
  const present = (xs: (string | null)[]) => xs.filter((x): x is string => !!x);
  const presentEmails = present(emails);

  const [takenUsers, takenEmails, takenDocs] = await Promise.all([
    prisma.user.findMany({
      where: { universityId: { in: ids } },
      select: { universityId: true },
    }),
    presentEmails.length
      ? prisma.user.findMany({
          where: {
            OR: presentEmails.map((email) => ({
              email: { equals: email, mode: "insensitive" as const },
            })),
          },
          select: { email: true },
        })
      : Promise.resolve([]),
    prisma.studentDocument.findMany({
      where: {
        OR: [
          { documentType: { code: "PASSPORT" }, number: { in: present(passports) } },
          { documentType: { code: "RESIDENCY" }, number: { in: present(residencies) } },
        ],
      },
      select: { number: true, documentType: { select: { code: true } } },
    }),
  ]);
  const takenOf = (type: "PASSPORT" | "RESIDENCY") =>
    new Set(takenDocs.filter((d) => d.documentType?.code === type).map((d) => d.number));

  const check = (
    values: (string | null)[],
    taken: Set<string | null>,
    label: string,
    show: (v: string) => string = (v) => v,
  ) => {
    const seen = new Set<string>();
    values.forEach((v, i) => {
      if (!v) return;
      if (taken.has(v)) reasons[i].push(`${label} ${show(v)} already exists`);
      else if (seen.has(v))
        reasons[i].push(`${label} ${show(v)} repeats an earlier row`);
      else seen.add(v);
    });
  };
  check(
    ids,
    new Set(takenUsers.map((u) => u.universityId)),
    "University ID",
    (v) => String(formatUniversityId(v)),
  );
  check(
    emails.map((e) => e?.toLowerCase() ?? null),
    new Set(takenEmails.map((u) => u.email?.toLowerCase() ?? null)),
    "Email",
  );
  check(passports, takenOf("PASSPORT"), "Passport number");
  check(residencies, takenOf("RESIDENCY"), "Residency number");
  return reasons;
}
