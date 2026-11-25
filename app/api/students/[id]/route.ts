import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { cleanupUserFilesBeforeDelete } from "@/lib/server/files";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { parseUpdateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

/** `{id}` is the student's user id (Student is keyed by userId). */
type Ctx = { params: Promise<{ id: string }> };

/**
 * The target must still be a STUDENT. A user promoted to STAFF/ADMIN keeps their Student row,
 * but must not be reachable here (STAFF could otherwise rename them or change their login
 * identifiers); staff accounts are managed through /api/staff.
 */
async function findStudent(id: string) {
  const student = await prisma.student.findFirst({
    where: { userId: id, user: { role: "STUDENT" } },
    include: studentInclude,
  });
  if (!student) throw notFound("Student not found");
  return student;
}

/** GET /api/students/{id} (ADMIN, STAFF). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN", "STAFF");
  return NextResponse.json(toStudentDto(await findStudent((await params).id)));
});

/** PATCH /api/students/{id} — update profile, including the optional email (ADMIN, STAFF). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireRole("ADMIN", "STAFF");
  const current = await findStudent((await params).id);
  const { data, user, referencedFileIds } = await parseUpdateStudent(await readJson(req), current, { self: false });
  if (referencedFileIds.length) {
    await assertFilesOwnedBy(referencedFileIds, session.user.id, true);
  }

  const [student] = await prisma.$transaction([
    prisma.student.update({ where: { userId: current.userId }, data, include: studentInclude }),
    ...(user ? [prisma.user.update({ where: { id: current.userId }, data: user })] : []),
  ]);
  return NextResponse.json(toStudentDto(student));
});

/**
 * DELETE /api/students/{id} (ADMIN) — removes the user through Better Auth's admin API;
 * the student profile, sessions and accounts cascade with it.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const student = await findStudent((await params).id);
  await cleanupUserFilesBeforeDelete(student.userId);
  await auth.api.removeUser({ headers: await headers(), body: { userId: student.userId } });
  return NextResponse.json({ ok: true });
});
