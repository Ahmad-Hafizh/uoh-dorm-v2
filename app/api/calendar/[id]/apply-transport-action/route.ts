import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  ensureDefaultTransportSetup,
  toTransportConfigDto,
} from "@/lib/server/transport-config";
import {
  CALENDAR_TRANSPORT_ACTIONS,
  getEffectiveResumeDate,
} from "@/lib/calendar/calendar-validation";
import {
  buildSuggestedBreakNotice,
  expandAcademicDaysInRange,
} from "@/lib/calendar/transport-suggestions";

type Ctx = { params: Promise<{ id: string }> };

const applyTransportActionSchema = z.object({
  action: z.enum(CALENDAR_TRANSPORT_ACTIONS).optional(),
  autoFillNotice: z.boolean().optional().default(true),
});

/**
 * POST /api/calendar/[id]/apply-transport-action — Explicitly execute a 1-click transport action
 * suggested by an AcademicCalendarEvent inside a database transaction.
 * ADMIN only (403 for STAFF/STUDENT).
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireScope("transport:manage");
  const { id } = await params;

  let bodyInput: z.infer<typeof applyTransportActionSchema> = { autoFillNotice: true };
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("application/json")) {
    const raw = await req.json().catch(() => ({}));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      bodyInput = applyTransportActionSchema.parse(raw);
    }
  }

  const event = await prisma.academicCalendarEvent.findUnique({
    where: { id },
  });
  if (!event) throw notFound("Academic calendar event not found");

  const action = bodyInput.action ?? event.suggestedTransportAction;
  if (action === "NONE") {
    throw badRequest("This calendar event has no transport action to apply");
  }

  await ensureDefaultTransportSetup();

  const startDateIso = formatDateOnlyUtc(event.startDate);
  const endDateIso = formatDateOnlyUtc(event.endDate);
  const resumeDateIso = event.resumeDate ? formatDateOnlyUtc(event.resumeDate) : null;
  const effectiveResumeDateIso = getEffectiveResumeDate({
    category: event.category,
    endDate: endDateIso,
    resumeDate: resumeDateIso,
    suggestedTransportAction: event.suggestedTransportAction,
  });

  if (action === "SUSPEND_DAY") {
    const activeTerm = await prisma.academicTerm.findFirst({
      where: { isActive: true },
      select: { id: true },
    });
    if (!activeTerm) {
      throw badRequest("No active academic term is configured for CampusDayOverride");
    }

    const academicDates = expandAcademicDaysInRange(startDateIso, endDateIso);
    if (academicDates.length === 0) {
      throw badRequest("No Saudi academic days (Sunday–Thursday) fall within this event range");
    }

    const dateUtcMap = new Map<string, Date>();
    for (const d of academicDates) {
      const range = getRiyadhDateRange(d);
      if (range) dateUtcMap.set(d, range.dateOnlyUtc);
    }

    const createdOverrideDates = await prisma.$transaction(
      async (tx) => {
        const existingOverrides = await tx.campusDayOverride.findMany({
          where: {
            termId: activeTerm.id,
            building: null,
            date: { in: [...dateUtcMap.values()] },
          },
          select: { date: true },
        });
        const existingDateSet = new Set(existingOverrides.map((o) => formatDateOnlyUtc(o.date)));

        const toCreateDates = academicDates.filter((d) => !existingDateSet.has(d));
        if (toCreateDates.length > 0) {
          await tx.campusDayOverride.createMany({
            data: toCreateDates.map((d) => ({
              termId: activeTerm.id,
              date: dateUtcMap.get(d)!,
              type: "SUSPENDED" as const,
              building: null,
              titleEn: event.titleEn,
              titleAr: event.titleAr,
              notes: `Applied from Academic Calendar (${startDateIso}..${endDateIso})`,
              createdById: session.user.id,
            })),
          });
        }
        return toCreateDates;
      },
      { maxWait: 10000, timeout: 20000 },
    );

    return NextResponse.json({
      ok: true,
      action,
      eventId: event.id,
      createdOverrideDates,
      skippedCount: academicDates.length - createdOverrideDates.length,
    });
  }

  const updatedConfig = await prisma.$transaction(
    async (tx) => {
      if (action === "ENABLE_EXAM_MODE") {
        return tx.transportConfig.update({
          where: { id: "default" },
          data: { activeMode: "EXAM" },
        });
      }

      if (action === "ENABLE_BREAK_MODE") {
        const notice = buildSuggestedBreakNotice({
          titleEn: event.titleEn,
          titleAr: event.titleAr,
          resumeDate: effectiveResumeDateIso,
          category: event.category,
          endDate: endDateIso,
          suggestedTransportAction: event.suggestedTransportAction,
        });
        return tx.transportConfig.update({
          where: { id: "default" },
          data: {
            activeMode: "BREAK",
            ...(bodyInput.autoFillNotice !== false
              ? {
                  breakNoticeEn: notice.en,
                  breakNoticeAr: notice.ar,
                }
              : {}),
          },
        });
      }

      // RESUME_REGULAR
      return tx.transportConfig.update({
        where: { id: "default" },
        data: { activeMode: "REGULAR" },
      });
    },
    { maxWait: 10000, timeout: 20000 },
  );

  return NextResponse.json({
    ok: true,
    action,
    eventId: event.id,
    config: toTransportConfigDto(updatedConfig),
  });
});
