import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole } from "@/lib/server/http";
import { createStudents } from "@/lib/server/create-students";
import { parseCreateStudent, studentInclude, toStudentDto } from "@/lib/server/students";

/** GET /api/students — all students (ADMIN, STAFF). */
export const GET = handle(async () => {
  await requireRole("ADMIN", "STAFF");
  const rows = await prisma.student.findMany({
    include: studentInclude,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(rows.map(toStudentDto));
});

/**
 * POST /api/students — create a student account and profile in one transaction (ADMIN, STAFF).
 * The university ID is the login ID (user.universityId); email is optional. See createStudents.
 */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");
  const [student] = await createStudents([parseCreateStudent(await readJson(req))]);
  return NextResponse.json(toStudentDto(student), { status: 201 });
});
