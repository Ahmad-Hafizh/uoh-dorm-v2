import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import { ensureDefaultTransportSetup } from "@/lib/server/transport-config";
import { computeCalendarTransportSuggestions } from "@/lib/calendar/transport-suggestions";

/**
 * GET /api/calendar/transport-suggestions — Compute actionable transport suggestions
 * from published AcademicCalendarEvents against live TransportConfig & CampusDayOverrides.
 * ADMIN & STAFF only.
 */
export const GET = handle(async () => {
  await requireAnyScope("transport:read", "transport:manage", "calendar:manage");

  const todayDate = getRiyadhTodayIsoDate();

  const [setup, activeTerm, events] = await Promise.all([
    ensureDefaultTransportSetup(),
    prisma.academicTerm.findFirst({
      where: { isActive: true },
      select: { id: true },
    }),
    prisma.academicCalendarEvent.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        academicYear: true,
        category: true,
        titleEn: true,
        titleAr: true,
        startDate: true,
        endDate: true,
        resumeDate: true,
        suggestedTransportAction: true,
        isPublished: true,
      },
      orderBy: [{ startDate: "asc" }],
    }),
  ]);

  const campusWideOverrides = activeTerm
    ? await prisma.campusDayOverride.findMany({
        where: {
          termId: activeTerm.id,
          building: null,
        },
        select: { date: true },
      })
    : [];

  const existingOverrideDates = new Set(campusWideOverrides.map((o) => formatDateOnlyUtc(o.date)));

  const suggestions = computeCalendarTransportSuggestions({
    events: events.map((ev) => ({
      id: ev.id,
      academicYear: ev.academicYear,
      category: ev.category,
      titleEn: ev.titleEn,
      titleAr: ev.titleAr,
      startDate: formatDateOnlyUtc(ev.startDate),
      endDate: formatDateOnlyUtc(ev.endDate),
      resumeDate: ev.resumeDate ? formatDateOnlyUtc(ev.resumeDate) : null,
      suggestedTransportAction: ev.suggestedTransportAction,
      isPublished: ev.isPublished,
    })),
    todayRiyadhIso: todayDate,
    activeMode: setup.config.activeMode,
    existingOverrideDates,
  });

  return NextResponse.json(
    {
      todayDate,
      activeMode: setup.config.activeMode,
      suggestions,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
