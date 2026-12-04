import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole } from "@/lib/server/http";
import { createStudents } from "@/lib/server/create-students";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { parseSingleCreateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

/** GET /api/students — all students (ADMIN, STAFF). */
export const GET = handle(async () => {
  await requireRole("ADMIN", "STAFF");
  const rows = await prisma.student.findMany({
    // Only current students; promoted users keep their Student row but are listed under staff.
    where: { user: { role: "STUDENT" } },
    include: studentInclude,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(rows.map(toStudentDto));
});

/**
 * POST /api/students — create a student account and profile in one transaction (ADMIN, STAFF).
 * Requires email and registration-sheet fields, and persists any optional academic, housing,
 * or document fields provided (see parseSingleCreateStudent). Without a manual password, the
 * initial password defaults to the normalized University ID (digits without leading "S"), and
 * the student must change it at first sign-in (`mustChangePassword: true`).
 */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("ADMIN", "STAFF");
  const { input, referencedFileIds } = await parseSingleCreateStudent(await readJson(req));
  if (referencedFileIds.length) {
    await assertFilesOwnedBy(referencedFileIds, session.user.id, true);
  }
  const [student] = await createStudents([input]);
  return NextResponse.json(toStudentDto(student), { status: 201 });
});
