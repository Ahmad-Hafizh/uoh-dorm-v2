import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole } from "@/lib/server/http";
import { createStudents } from "@/lib/server/create-students";
import { parseCreateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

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
 * Takes only the registration-sheet fields (see parseCreateStudent); the rest is filled in by
 * editing. Without a password the initial one is the university ID ("S202120"); the student
 * must change it at first sign-in.
 */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");
  const [student] = await createStudents([parseCreateStudent(await readJson(req))]);
  return NextResponse.json(toStudentDto(student), { status: 201 });
});
