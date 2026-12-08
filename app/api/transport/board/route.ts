import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";
import { addDaysToIsoDate, getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { DEFAULT_DB_RETURN_WAVES } from "@/lib/schedule/transport-config-validation";
import { resolveTripsForDay } from "@/lib/schedule/transport-auto-suggest";
import { toCampusOverrideDto } from "@/lib/server/schedules";
import {
  ensureDefaultTransportSetup,
  toStudentBusCheckinDto,
  toTransportConfigDto,
  toTransportTripDto,
  toTransportZoneDto,
  type TransportTripDto,
} from "@/lib/server/transport-config";

function sanitizeBoardTrips(trips: ReturnType<typeof toTransportTripDto>[]): TransportTripDto[] {
  return trips.map((t) => ({
    ...t,
    assignments: t.assignments.filter((a) => a.bus.isActive),
  }));
}

/**
 * GET /api/transport/board — Live Bus Schedule Board & 1-Tap Check-in payload for Student Dashboard
 * (also readable by ADMIN/STAFF).
 *
 * Independently honors:
 * - `showBusScheduleToStudents` (controls whether the bus schedule & trip details are visible to students)
 * - `showReturnWavesOnly` (controls whether only return waves are shown on the student card)
 * - `enableBusCheckin` (independently controls 1-tap check-in availability for transport-needing students)
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStudent = session.user.role === "STUDENT";

  const setup = await ensureDefaultTransportSetup();
  const todayDate = getRiyadhTodayIsoDate();
  const tomorrowDate = addDaysToIsoDate(todayDate, 1);

  const todayRange = getRiyadhDateRange(todayDate)!;
  const tomorrowRange = getRiyadhDateRange(tomorrowDate)!;
  const todayDayOfWeek = todayRange.dayOfWeek;
  const tomorrowDayOfWeek = tomorrowRange.dayOfWeek;

  const showBusSchedule = isStudent ? setup.config.showBusScheduleToStudents : true;
  const showReturnWavesOnly = setup.config.showReturnWavesOnly;
  const enableBusCheckin = setup.config.enableBusCheckin;

  const activeTerm = await prisma.academicTerm.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  const activeModeTrips = setup.trips.filter(
    (trip) => trip.isActive && trip.mode === setup.config.activeMode,
  );

  const todayOutboundResolved = resolveTripsForDay(activeModeTrips, todayDayOfWeek, "OUTBOUND");
  const todayReturnResolved = resolveTripsForDay(activeModeTrips, todayDayOfWeek, "RETURN");
  const tomorrowOutboundResolved = resolveTripsForDay(
    activeModeTrips,
    tomorrowDayOfWeek,
    "OUTBOUND",
  );
  const tomorrowReturnResolved = resolveTripsForDay(activeModeTrips, tomorrowDayOfWeek, "RETURN");

  const todayReturnWaveMinutes =
    showBusSchedule || enableBusCheckin
      ? (() => {
          const mins = [
            ...new Set(todayReturnResolved.trips.map((t) => t.departureMinute)),
          ].sort((a, b) => a - b);
          return mins.length > 0 ? mins : [...DEFAULT_DB_RETURN_WAVES];
        })()
      : [];

  const tomorrowReturnWaveMinutes =
    showBusSchedule || enableBusCheckin
      ? (() => {
          const mins = [
            ...new Set(tomorrowReturnResolved.trips.map((t) => t.departureMinute)),
          ].sort((a, b) => a - b);
          return mins.length > 0 ? mins : [...DEFAULT_DB_RETURN_WAVES];
        })()
      : [];

  const shouldLoadStudentSchedule = isStudent && Boolean(activeTerm);
  const shouldLoadBoardContext = showBusSchedule || enableBusCheckin;

  const [studentSchedule, overrides, myCheckinRows] = await Promise.all([
    shouldLoadStudentSchedule && activeTerm
      ? prisma.studentSchedule.findUnique({
          where: {
            studentId_termId: {
              studentId: session.user.id,
              termId: activeTerm.id,
            },
          },
          select: { needsTransport: true },
        })
      : Promise.resolve(null),
    shouldLoadBoardContext && activeTerm
      ? prisma.campusDayOverride.findMany({
          where: {
            termId: activeTerm.id,
            date: { in: [todayRange.dateOnlyUtc, tomorrowRange.dateOnlyUtc] },
          },
          include: { createdBy: { select: { id: true, name: true } } },
          orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        })
      : Promise.resolve([]),
    isStudent && enableBusCheckin && activeTerm
      ? prisma.studentBusCheckin.findMany({
          where: {
            studentId: session.user.id,
            termId: activeTerm.id,
            date: { in: [todayRange.dateOnlyUtc, tomorrowRange.dateOnlyUtc] },
          },
          orderBy: { date: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const studentNeedsTransport = isStudent ? Boolean(studentSchedule?.needsTransport) : false;

  const overrideDtos = overrides.map(toCampusOverrideDto);
  const todayOverrides = overrideDtos.filter((o) => o.date === todayDate);
  const tomorrowOverrides = overrideDtos.filter((o) => o.date === tomorrowDate);

  const emptyDayTrips = {
    outbound: [] as TransportTripDto[],
    return: [] as TransportTripDto[],
    isOutboundDayOverride: false,
    isReturnDayOverride: false,
  };

  const todayTrips = showBusSchedule
    ? {
        outbound: sanitizeBoardTrips(todayOutboundResolved.trips.map(toTransportTripDto)),
        return: sanitizeBoardTrips(todayReturnResolved.trips.map(toTransportTripDto)),
        isOutboundDayOverride: todayOutboundResolved.isDayOverride,
        isReturnDayOverride: todayReturnResolved.isDayOverride,
      }
    : emptyDayTrips;

  const tomorrowTrips = showBusSchedule
    ? {
        outbound: sanitizeBoardTrips(tomorrowOutboundResolved.trips.map(toTransportTripDto)),
        return: sanitizeBoardTrips(tomorrowReturnResolved.trips.map(toTransportTripDto)),
        isOutboundDayOverride: tomorrowOutboundResolved.isDayOverride,
        isReturnDayOverride: tomorrowReturnResolved.isDayOverride,
      }
    : emptyDayTrips;

  const configDto = toTransportConfigDto(setup.config);

  return NextResponse.json(
    {
      visible: showBusSchedule,
      showBusSchedule,
      showReturnWavesOnly,
      enableBusCheckin,
      studentNeedsTransport,
      config: showBusSchedule
        ? configDto
        : {
            showBusScheduleToStudents: configDto.showBusScheduleToStudents,
            showReturnWavesOnly: configDto.showReturnWavesOnly,
            enableBusCheckin: configDto.enableBusCheckin,
            activeMode: configDto.activeMode,
            noticeEn: null,
            noticeAr: null,
          },
      zones: showBusSchedule ? setup.zones.map(toTransportZoneDto) : [],
      todayDate,
      todayDayOfWeek,
      tomorrowDate,
      tomorrowDayOfWeek,
      todayTrips,
      tomorrowTrips,
      todayReturnWaveMinutes,
      tomorrowReturnWaveMinutes,
      todayOverrides: shouldLoadBoardContext ? todayOverrides : [],
      tomorrowOverrides: shouldLoadBoardContext ? tomorrowOverrides : [],
      myCheckins: myCheckinRows.map(toStudentBusCheckinDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
