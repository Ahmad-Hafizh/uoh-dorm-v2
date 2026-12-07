import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";
import { addDaysToIsoDate, getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { toCampusOverrideDto } from "@/lib/server/schedules";
import {
  ensureDefaultTransportSetup,
  toStudentBusCheckinDto,
  toTransportConfigDto,
  toTransportTripDto,
  toTransportZoneDto,
} from "@/lib/server/transport-config";

/**
 * GET /api/transport/board — Live Bus Schedule Board for Student Dashboard (also readable by ADMIN/STAFF).
 * Respects `TransportConfig.showBusScheduleToStudents` for STUDENT callers.
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStudent = session.user.role === "STUDENT";

  const setup = await ensureDefaultTransportSetup();
  const todayDate = getRiyadhTodayIsoDate();
  const tomorrowDate = addDaysToIsoDate(todayDate, 1);

  if (isStudent && !setup.config.showBusScheduleToStudents) {
    return NextResponse.json(
      {
        visible: false,
        config: {
          showBusScheduleToStudents: false,
        },
        zones: [],
        trips: [],
        todayDate,
        tomorrowDate,
        todayOverrides: [],
        tomorrowOverrides: [],
        myCheckins: [],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const todayUtc = getRiyadhDateRange(todayDate)!.dateOnlyUtc;
  const tomorrowUtc = getRiyadhDateRange(tomorrowDate)!.dateOnlyUtc;

  const activeTerm = await prisma.academicTerm.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  const [overrides, myCheckinRows] = await Promise.all([
    activeTerm
      ? prisma.campusDayOverride.findMany({
          where: {
            termId: activeTerm.id,
            date: { in: [todayUtc, tomorrowUtc] },
          },
          include: { createdBy: { select: { id: true, name: true } } },
          orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        })
      : Promise.resolve([]),
    isStudent && activeTerm
      ? prisma.studentBusCheckin.findMany({
          where: {
            studentId: session.user.id,
            termId: activeTerm.id,
            date: { in: [todayUtc, tomorrowUtc] },
          },
          orderBy: { date: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const overrideDtos = overrides.map(toCampusOverrideDto);
  const todayOverrides = overrideDtos.filter((o) => o.date === todayDate);
  const tomorrowOverrides = overrideDtos.filter((o) => o.date === tomorrowDate);

  const activeTrips = setup.trips
    .filter((trip) => trip.isActive && trip.mode === setup.config.activeMode)
    .map((trip) => ({
      ...toTransportTripDto(trip),
      assignments: toTransportTripDto(trip).assignments.filter((a) => a.bus.isActive),
    }));

  return NextResponse.json(
    {
      visible: true,
      config: toTransportConfigDto(setup.config),
      zones: setup.zones.map(toTransportZoneDto),
      trips: activeTrips,
      todayDate,
      tomorrowDate,
      todayOverrides,
      tomorrowOverrides,
      myCheckins: myCheckinRows.map(toStudentBusCheckinDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
