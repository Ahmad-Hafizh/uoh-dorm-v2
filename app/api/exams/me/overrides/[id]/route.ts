import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, requireRole } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/exams/me/overrides/[id] — Delete the student's own exam override so the course
 * reverts to `MASTER_AUTO`. Strictly checks `studentId === session.user.id` (returns 404 otherwise).
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireRole("STUDENT");
  const { id } = await params;

  const existing = await prisma.studentExamOverride.findFirst({
    where: {
      id,
      studentId: session.user.id,
    },
    select: { id: true },
  });

  if (!existing) {
    throw notFound("Exam override not found");
  }

  await prisma.studentExamOverride.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
});
