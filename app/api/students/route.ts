import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole } from "@/lib/server/http";
import { createStudents } from "@/lib/server/create-students";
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
 * or document fields provided (see parseSingleCreateStudent). Without a password, a random
 * one-time initial password is generated and returned once in `initialPassword`; the student
 * must change it at first sign-in.
 */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");
  const input = await parseSingleCreateStudent(await readJson(req));
  const [student] = await createStudents([input]);
  return NextResponse.json(
    {
      ...toStudentDto(student),
      ...(input.account.passwordIsDefault ? { initialPassword: input.account.password } : {}),
    },
    { status: 201 },
  );
});
