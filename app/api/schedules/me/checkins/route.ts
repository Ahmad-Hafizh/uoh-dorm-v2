import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireRole } from "@/lib/server/http";
import { addDaysToIsoDate, getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { upsertStudentBusCheckinSchema } from "@/lib/schedule/transport-config-validation";
import { requireOwnStudentId, toAcademicTermDto } from "@/lib/server/schedules";
import { toStudentBusCheckinDto } from "@/lib/server/transport-config";

/**
 * GET /api/schedules/me/checkins — Return the signed-in student's 1-tap bus check-ins
 * for today & tomorrow (Asia/Riyadh) in the active term. STUDENT only (anti-IDOR).
 */
export const GET = handle(async () => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);

  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  const todayDate = getRiyadhTodayIsoDate();
  const tomorrowDate = addDaysToIsoDate(todayDate, 1);

  if (!activeTerm) {
    return NextResponse.json(
      { term: null, todayDate, tomorrowDate, checkins: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const todayUtc = getRiyadhDateRange(todayDate)!.dateOnlyUtc;
  const maxUtc = getRiyadhDateRange(addDaysToIsoDate(todayDate, 2))!.dateOnlyUtc;

  const rows = await prisma.studentBusCheckin.findMany({
    where: {
      studentId,
      termId: activeTerm.id,
      date: { gte: todayUtc, lte: maxUtc },
    },
    orderBy: { date: "asc" },
  });

  return NextResponse.json(
    {
      term: toAcademicTermDto(activeTerm),
      todayDate,
      tomorrowDate,
      checkins: rows.map(toStudentBusCheckinDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

async function handleUpsertCheckin(req: Request) {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);
  const input = upsertStudentBusCheckinSchema.parse(await readJson(req));

  const todayIso = getRiyadhTodayIsoDate();
  const maxAllowedIso = addDaysToIsoDate(todayIso, 2);
  if (input.date < todayIso || input.date > maxAllowedIso) {
    throw badRequest(
      `date: check-in is only allowed between ${todayIso} and ${maxAllowedIso} (Asia/Riyadh)`,
    );
  }

  const dateRange = getRiyadhDateRange(input.date);
  if (!dateRange) {
    throw badRequest("date: must be a valid calendar date in YYYY-MM-DD format");
  }

  const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  if (!activeTerm) {
    throw badRequest("No active academic term is configured");
  }

  const returnWaveMinute =
    input.status === "EARLY_RETURN" ? (input.returnWaveMinute ?? null) : null;

  const saved = await prisma.studentBusCheckin.upsert({
    where: {
      studentId_date: {
        studentId,
        date: dateRange.dateOnlyUtc,
      },
    },
    create: {
      studentId,
      termId: activeTerm.id,
      date: dateRange.dateOnlyUtc,
      status: input.status,
      returnWaveMinute,
      reason: input.reason ?? null,
    },
    update: {
      termId: activeTerm.id,
      status: input.status,
      returnWaveMinute,
      reason: input.reason ?? null,
    },
  });

  return NextResponse.json({ checkin: toStudentBusCheckinDto(saved) });
}

export const PUT = handle(handleUpsertCheckin);
export const POST = handle(handleUpsertCheckin);
