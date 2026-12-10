import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";
import { addDaysToIsoDate, getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  DEFAULT_DB_RETURN_WAVES,
  resolveStudentBoardVisibility,
} from "@/lib/schedule/transport-config-validation";
import { resolveTripsForDay } from "@/lib/schedule/transport-auto-suggest";
import {
  DEFAULT_EXAM_RETURN_WAVES,
  resolveExamTripsForDate,
} from "@/lib/schedule/exam-validation";
import { resolveStudentExamSchedule } from "@/lib/server/exams";
import { loadCalendarHighlightsForBoard } from "@/lib/server/calendar";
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
 * Supports both `REGULAR` (day-of-week routes via `resolveTripsForDay`) and `EXAM` (date-scoped
 * routes via `resolveExamTripsForDate`, `examNoticeEn/Ar`, 11:00/15:00 return waves, and `nextExam`).
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStudent = session.user.role === "STUDENT";

  const setup = await ensureDefaultTransportSetup();
  const visibility = resolveStudentBoardVisibility(setup.config, isStudent);
  const { isBreakMode, isExamMode, showBusSchedule, showReturnWavesOnly, enableBusCheckin } =
    visibility;
  const todayDate = getRiyadhTodayIsoDate();
  const tomorrowDate = addDaysToIsoDate(todayDate, 1);

  const todayRange = getRiyadhDateRange(todayDate)!;
  const tomorrowRange = getRiyadhDateRange(tomorrowDate)!;
  const todayDayOfWeek = todayRange.dayOfWeek;
  const tomorrowDayOfWeek = tomorrowRange.dayOfWeek;

  const activeTerm = await prisma.academicTerm.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  const activeModeTrips = setup.trips.filter(
    (trip) => trip.isActive && trip.mode === setup.config.activeMode,
  );

  const todayOutboundResolved = isExamMode
    ? (() => {
        const r = resolveExamTripsForDate(activeModeTrips, todayDate, "OUTBOUND");
        return { trips: r.trips, isOverride: r.isDateOverride };
      })()
    : (() => {
        const r = resolveTripsForDay(activeModeTrips, todayDayOfWeek, "OUTBOUND");
        return { trips: r.trips, isOverride: r.isDayOverride };
      })();

  const todayReturnResolved = isExamMode
    ? (() => {
        const r = resolveExamTripsForDate(activeModeTrips, todayDate, "RETURN");
        return { trips: r.trips, isOverride: r.isDateOverride };
      })()
    : (() => {
        const r = resolveTripsForDay(activeModeTrips, todayDayOfWeek, "RETURN");
        return { trips: r.trips, isOverride: r.isDayOverride };
      })();

  const tomorrowOutboundResolved = isExamMode
    ? (() => {
        const r = resolveExamTripsForDate(activeModeTrips, tomorrowDate, "OUTBOUND");
        return { trips: r.trips, isOverride: r.isDateOverride };
      })()
    : (() => {
        const r = resolveTripsForDay(activeModeTrips, tomorrowDayOfWeek, "OUTBOUND");
        return { trips: r.trips, isOverride: r.isDayOverride };
      })();

  const tomorrowReturnResolved = isExamMode
    ? (() => {
        const r = resolveExamTripsForDate(activeModeTrips, tomorrowDate, "RETURN");
        return { trips: r.trips, isOverride: r.isDateOverride };
      })()
    : (() => {
        const r = resolveTripsForDay(activeModeTrips, tomorrowDayOfWeek, "RETURN");
        return { trips: r.trips, isOverride: r.isDayOverride };
      })();

  const fallbackReturnWaves = isExamMode ? DEFAULT_EXAM_RETURN_WAVES : DEFAULT_DB_RETURN_WAVES;

  const todayReturnWaveMinutes =
    showBusSchedule || enableBusCheckin
      ? (() => {
          const mins = [
            ...new Set(todayReturnResolved.trips.map((t) => t.departureMinute)),
          ].sort((a, b) => a - b);
          return mins.length > 0 ? mins : [...fallbackReturnWaves];
        })()
      : [];

  const tomorrowReturnWaveMinutes =
    showBusSchedule || enableBusCheckin
      ? (() => {
          const mins = [
            ...new Set(tomorrowReturnResolved.trips.map((t) => t.departureMinute)),
          ].sort((a, b) => a - b);
          return mins.length > 0 ? mins : [...fallbackReturnWaves];
        })()
      : [];

  const shouldLoadStudentSchedule = isStudent && Boolean(activeTerm);
  const shouldLoadBoardContext = showBusSchedule || enableBusCheckin;

  const [studentSchedule, overrides, myCheckinRows, studentExamSummary, calendarHighlights] =
    await Promise.all([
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
      isStudent && !isBreakMode && activeTerm
        ? resolveStudentExamSchedule(session.user.id, activeTerm.id)
        : Promise.resolve(null),
      loadCalendarHighlightsForBoard({
        todayDate,
        isBreakMode,
        isStudent,
        userId: session.user.id,
      }),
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
        isOutboundDayOverride: todayOutboundResolved.isOverride,
        isReturnDayOverride: todayReturnResolved.isOverride,
      }
    : emptyDayTrips;

  const tomorrowTrips = showBusSchedule
    ? {
        outbound: sanitizeBoardTrips(tomorrowOutboundResolved.trips.map(toTransportTripDto)),
        return: sanitizeBoardTrips(tomorrowReturnResolved.trips.map(toTransportTripDto)),
        isOutboundDayOverride: tomorrowOutboundResolved.isOverride,
        isReturnDayOverride: tomorrowReturnResolved.isOverride,
      }
    : emptyDayTrips;

  const configDto = toTransportConfigDto(setup.config);
  const effectiveNoticeEn = isExamMode
    ? configDto.examNoticeEn
    : isBreakMode
      ? configDto.breakNoticeEn
      : configDto.noticeEn;
  const effectiveNoticeAr = isExamMode
    ? configDto.examNoticeAr
    : isBreakMode
      ? configDto.breakNoticeAr
      : configDto.noticeAr;

  return NextResponse.json(
    {
      activeMode: configDto.activeMode,
      breakNotice: {
        en: configDto.breakNoticeEn,
        ar: configDto.breakNoticeAr,
      },
      visible: showBusSchedule,
      showBusSchedule,
      showReturnWavesOnly,
      enableBusCheckin,
      studentNeedsTransport,
      config: showBusSchedule
        ? {
            ...configDto,
            noticeEn: effectiveNoticeEn,
            noticeAr: effectiveNoticeAr,
          }
        : {
            showBusScheduleToStudents: configDto.showBusScheduleToStudents,
            showReturnWavesOnly: configDto.showReturnWavesOnly,
            enableBusCheckin: configDto.enableBusCheckin,
            activeMode: configDto.activeMode,
            noticeEn: null,
            noticeAr: null,
            examNoticeEn: null,
            examNoticeAr: null,
            breakNoticeEn: configDto.breakNoticeEn,
            breakNoticeAr: configDto.breakNoticeAr,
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
      nextExam: isBreakMode && isStudent ? null : (studentExamSummary?.nextExam ?? null),
      calendarHighlights,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
