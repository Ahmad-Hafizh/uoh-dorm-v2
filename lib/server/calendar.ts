import prisma from "@/lib/prisma";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import { getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  diffIsoDays,
  formatHijriRange,
  getEffectiveResumeDate,
  getEventStatus,
  type AcademicCalendarCategoryValue,
  type CalendarEventStatusValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";
import type { Prisma } from "@/prisma/generated/prisma/client";

export const calendarEventInclude = {
  term: {
    select: {
      id: true,
      code: true,
      nameEn: true,
      nameAr: true,
    },
  },
  linkedForm: {
    select: {
      id: true,
      title: true,
      draft: true,
      opensAt: true,
      closesAt: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.AcademicCalendarEventInclude;

export type AcademicCalendarEventWithRelations = Prisma.AcademicCalendarEventGetPayload<{
  include: typeof calendarEventInclude;
}>;

export interface AcademicCalendarLinkedFormDto {
  id: string;
  title: string;
  draft: boolean;
  isActive: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

export interface AcademicCalendarEventDto {
  id: string;
  academicYear: string;
  termId: string | null;
  term: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  } | null;
  dedupKey: string;
  category: AcademicCalendarCategoryValue;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  location: string | null;
  startDate: string;
  endDate: string;
  resumeDate: string | null;
  effectiveResumeDate: string | null;
  hijriLabel: string | null;
  hijriRangeEn: string;
  hijriRangeAr: string;
  suggestedTransportAction: CalendarTransportActionValue;
  linkedFormId: string | null;
  linkedForm: AcademicCalendarLinkedFormDto | null;
  hasSubmittedLinkedForm: boolean;
  actionUrl: string | null;
  actionLabelEn: string | null;
  actionLabelAr: string | null;
  isPublished: boolean;
  status: CalendarEventStatusValue;
  daysUntilStart: number;
  daysUntilEnd: number;
  daysUntilResume: number | null;
  createdById: string | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export function isLinkedFormActiveNow(
  form: { draft: boolean; opensAt: Date | null; closesAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (form.draft) return false;
  if (form.opensAt && form.opensAt > now) return false;
  if (form.closesAt && form.closesAt <= now) return false;
  return true;
}

/**
 * Batch-fetches the set of `formId`s already submitted by a student in a single query (anti-N+1).
 */
export async function getSubmittedFormIdsForStudent(
  studentUserId: string,
  formIds: readonly string[],
): Promise<Set<string>> {
  const uniqueIds = [...new Set(formIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Set();

  const submissions = await prisma.formSubmission.findMany({
    where: {
      studentId: studentUserId,
      formId: { in: uniqueIds },
    },
    select: { formId: true },
  });

  return new Set(submissions.map((s) => s.formId));
}

export function toAcademicCalendarEventDto(
  event: AcademicCalendarEventWithRelations,
  options: {
    todayRiyadhIso?: string;
    submittedFormIds?: ReadonlySet<string>;
    now?: Date;
  } = {},
): AcademicCalendarEventDto {
  const todayIso = options.todayRiyadhIso ?? getRiyadhTodayIsoDate();
  const now = options.now ?? new Date();
  const startDate = formatDateOnlyUtc(event.startDate);
  const endDate = formatDateOnlyUtc(event.endDate);
  const resumeDate = event.resumeDate ? formatDateOnlyUtc(event.resumeDate) : null;
  const effectiveResumeDate = getEffectiveResumeDate({
    category: event.category,
    endDate,
    resumeDate,
    suggestedTransportAction: event.suggestedTransportAction,
  });
  const timing = getEventStatus(
    { startDate, endDate, resumeDate: effectiveResumeDate },
    todayIso,
  );

  return {
    id: event.id,
    academicYear: event.academicYear,
    termId: event.termId,
    term: event.term
      ? {
          id: event.term.id,
          code: event.term.code,
          nameEn: event.term.nameEn,
          nameAr: event.term.nameAr,
        }
      : null,
    dedupKey: event.dedupKey,
    category: event.category,
    titleEn: event.titleEn,
    titleAr: event.titleAr,
    descriptionEn: event.descriptionEn,
    descriptionAr: event.descriptionAr,
    location: event.location,
    startDate,
    endDate,
    resumeDate,
    effectiveResumeDate,
    hijriLabel: event.hijriLabel,
    hijriRangeEn: event.hijriLabel || formatHijriRange(startDate, endDate, "en"),
    hijriRangeAr: event.hijriLabel || formatHijriRange(startDate, endDate, "ar"),
    suggestedTransportAction: event.suggestedTransportAction,
    linkedFormId: event.linkedFormId,
    linkedForm: event.linkedForm
      ? {
          id: event.linkedForm.id,
          title: event.linkedForm.title,
          draft: event.linkedForm.draft,
          isActive: isLinkedFormActiveNow(event.linkedForm, now),
          opensAt: event.linkedForm.opensAt ? event.linkedForm.opensAt.toISOString() : null,
          closesAt: event.linkedForm.closesAt ? event.linkedForm.closesAt.toISOString() : null,
        }
      : null,
    hasSubmittedLinkedForm: Boolean(
      event.linkedFormId && options.submittedFormIds?.has(event.linkedFormId),
    ),
    actionUrl: event.actionUrl,
    actionLabelEn: event.actionLabelEn,
    actionLabelAr: event.actionLabelAr,
    isPublished: event.isPublished,
    status: timing.status,
    daysUntilStart: timing.daysUntilStart,
    daysUntilEnd: timing.daysUntilEnd,
    daysUntilResume: timing.daysUntilResume,
    createdById: event.createdById,
    createdBy: event.createdBy ? { id: event.createdBy.id, name: event.createdBy.name } : null,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export interface TransportBoardCalendarHighlights {
  activeBreakEvent: AcademicCalendarEventDto | null;
  upcomingCalendarEvents: AcademicCalendarEventDto[];
}

export interface BreakEventCandidate {
  isPublished: boolean;
  category: string;
  suggestedTransportAction: string;
  startDate: string;
  endDate: string;
  resumeDate?: string | null;
}

/**
 * Pure selector for `activeBreakEvent` during BREAK mode:
 * - Only considers published events with `category === "HOLIDAY"` or
 *   `suggestedTransportAction === "ENABLE_BREAK_MODE"`.
 * - Matches only if currently active (`startDate <= todayRiyadh <= endDate`) OR starting within
 *   `0..2` days (`daysUntilStart >= 0 && daysUntilStart <= 2`).
 * - Prefers an active-today event over an upcoming H-0..H-2 event, and returns `null` when no
 *   event falls inside that window.
 */
export function resolveActiveBreakEvent<T extends BreakEventCandidate>(
  events: readonly T[],
  todayRiyadhIso: string,
): (T & { effectiveResumeDate: string | null }) | null {
  const eligible = events.filter(
    (ev) =>
      ev.isPublished &&
      (ev.category === "HOLIDAY" || ev.suggestedTransportAction === "ENABLE_BREAK_MODE"),
  );

  const activeToday = eligible.find(
    (ev) => todayRiyadhIso >= ev.startDate && todayRiyadhIso <= ev.endDate,
  );
  if (activeToday) {
    return {
      ...activeToday,
      effectiveResumeDate: getEffectiveResumeDate(activeToday),
    };
  }

  let nearestUpcoming: T | null = null;
  let nearestDays = Number.POSITIVE_INFINITY;
  for (const ev of eligible) {
    const daysUntilStart = diffIsoDays(todayRiyadhIso, ev.startDate);
    if (daysUntilStart >= 0 && daysUntilStart <= 2 && daysUntilStart < nearestDays) {
      nearestDays = daysUntilStart;
      nearestUpcoming = ev;
    }
  }

  if (!nearestUpcoming) return null;
  return {
    ...nearestUpcoming,
    effectiveResumeDate: getEffectiveResumeDate(nearestUpcoming),
  };
}

/**
 * Loads lightweight calendar highlights for `GET /api/transport/board`:
 * - `activeBreakEvent`: when `isBreakMode`, finds an active-today or H-0..H-2 published
 *   `HOLIDAY` / `ENABLE_BREAK_MODE` event with its effective `resumeDate` so the student
 *   dashboard can render "Classes resume in X days".
 * - `upcomingCalendarEvents`: up to 3 published `ACTIVE` or `UPCOMING` events (with batch
 *   `hasSubmittedLinkedForm` for students).
 */
export async function loadCalendarHighlightsForBoard(params: {
  todayDate: string;
  isBreakMode: boolean;
  isStudent: boolean;
  userId: string;
}): Promise<TransportBoardCalendarHighlights> {
  const { todayDate, isBreakMode, isStudent, userId } = params;
  const todayRange = getRiyadhDateRange(todayDate);
  if (!todayRange) {
    return { activeBreakEvent: null, upcomingCalendarEvents: [] };
  }

  const [upcomingRows, breakHolidayRows] = await Promise.all([
    prisma.academicCalendarEvent.findMany({
      where: {
        isPublished: true,
        endDate: { gte: todayRange.dateOnlyUtc },
      },
      include: calendarEventInclude,
      orderBy: [{ startDate: "asc" }, { endDate: "asc" }, { createdAt: "asc" }],
      take: 3,
    }),
    isBreakMode
      ? prisma.academicCalendarEvent.findMany({
          where: {
            isPublished: true,
            OR: [
              { category: "HOLIDAY" },
              { suggestedTransportAction: "ENABLE_BREAK_MODE" },
            ],
            endDate: { gte: todayRange.dateOnlyUtc },
          },
          include: calendarEventInclude,
          orderBy: [{ startDate: "asc" }],
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  const resolvedBreak =
    isBreakMode && breakHolidayRows.length > 0
      ? resolveActiveBreakEvent(
          breakHolidayRows.map((row) => ({
            row,
            isPublished: row.isPublished,
            category: row.category,
            suggestedTransportAction: row.suggestedTransportAction,
            startDate: formatDateOnlyUtc(row.startDate),
            endDate: formatDateOnlyUtc(row.endDate),
            resumeDate: row.resumeDate ? formatDateOnlyUtc(row.resumeDate) : null,
          })),
          todayDate,
        )
      : null;
  const activeBreakRow = resolvedBreak?.row ?? null;

  const allLinkedFormIds = [
    ...upcomingRows.map((e) => e.linkedFormId),
    activeBreakRow?.linkedFormId ?? null,
  ].filter((id): id is string => Boolean(id));

  const submittedFormIds = isStudent
    ? await getSubmittedFormIdsForStudent(userId, allLinkedFormIds)
    : new Set<string>();

  const now = new Date();
  const activeBreakDto = activeBreakRow
    ? (() => {
        const dto = toAcademicCalendarEventDto(activeBreakRow, {
          todayRiyadhIso: todayDate,
          submittedFormIds,
          now,
        });
        return {
          ...dto,
          resumeDate: dto.effectiveResumeDate,
        };
      })()
    : null;

  return {
    activeBreakEvent: activeBreakDto,
    upcomingCalendarEvents: upcomingRows.map((ev) =>
      toAcademicCalendarEventDto(ev, {
        todayRiyadhIso: todayDate,
        submittedFormIds,
        now,
      }),
    ),
  };
}
