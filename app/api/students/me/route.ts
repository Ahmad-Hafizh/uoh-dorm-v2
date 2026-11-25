import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { parseUpdateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

async function ownStudent(userId: string) {
  const student = await prisma.student.findUnique({ where: { userId }, include: studentInclude });
  if (!student) throw notFound("Student profile not found");
  return student;
}

/** Own profile, without staff-only notes. */
function toOwnDto(student: Awaited<ReturnType<typeof ownStudent>>) {
  const dto: Partial<ReturnType<typeof toStudentDto>> = toStudentDto(student);
  delete dto.adminNotes;
  return dto;
}

/** GET /api/students/me (STUDENT). */
export const GET = handle(async () => {
  const session = await requireRole("STUDENT");
  return NextResponse.json(toOwnDto(await ownStudent(session.user.id)));
});

/**
 * PATCH /api/students/me (STUDENT). University ID, academic status and admin notes are
 * ignored here; only staff can change them.
 */
export const PATCH = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const current = await ownStudent(session.user.id);
  const { data, user, referencedFileIds } = await parseUpdateStudent(await readJson(req), current, {
    self: true,
  });

  // Prevent IDOR: students may only attach FileRecord IDs they uploaded themselves.
  if (referencedFileIds.length) {
    await assertFilesOwnedBy(referencedFileIds, session.user.id, false);
  }

  const [student] = await prisma.$transaction([
    prisma.student.update({ where: { userId: current.userId }, data, include: studentInclude }),
    ...(user ? [prisma.user.update({ where: { id: session.user.id }, data: user })] : []),
  ]);
  return NextResponse.json(toOwnDto(student));
});
