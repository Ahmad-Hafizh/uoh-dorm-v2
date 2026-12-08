import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, requireRole } from "@/lib/server/http";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { requireOwnStudentId } from "@/lib/server/schedules";

type Ctx = { params: Promise<{ date: string }> };

/**
 * DELETE /api/schedules/me/checkins/[date] — Remove the signed-in student's 1-tap bus check-in
 * for a specific YYYY-MM-DD date, reverting them to their normal timetable. STUDENT only (anti-IDOR).
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);
  const { date } = await params;

  const dateRange = getRiyadhDateRange(date);
  if (!dateRange) {
    throw badRequest("date: must be a valid calendar date in YYYY-MM-DD format");
  }

  const existing = await prisma.studentBusCheckin.findUnique({
    where: {
      studentId_date: {
        studentId,
        date: dateRange.dateOnlyUtc,
      },
    },
    select: { id: true },
  });

  if (!existing) {
    throw notFound("Bus check-in not found for this date");
  }

  await prisma.studentBusCheckin.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
});
