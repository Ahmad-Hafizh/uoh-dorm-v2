import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, requireRole } from "@/lib/server/http";
import { requireOwnStudentId } from "@/lib/server/schedules";

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/schedules/me/exceptions/[id] — delete a single-date schedule exception owned by
 * the signed-in student (STUDENT only, strict anti-IDOR).
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);
  const { id } = await params;

  const existing = await prisma.scheduleEntryException.findUnique({
    where: { id },
    select: {
      id: true,
      entry: {
        select: {
          schedule: {
            select: { studentId: true },
          },
        },
      },
    },
  });

  if (!existing || existing.entry.schedule.studentId !== studentId) {
    throw notFound("Schedule exception not found");
  }

  await prisma.scheduleEntryException.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
});
