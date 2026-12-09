import prisma from "@/lib/prisma";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import { getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  formatHijriRange,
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
  const timing = getEventStatus({ startDate, endDate, resumeDate }, todayIso);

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

/**
 * Loads lightweight calendar highlights for `GET /api/transport/board`:
 * - `activeBreakEvent`: when `isBreakMode`, finds the current (or nearest upcoming) published
 *   `HOLIDAY` event so the student dashboard can render "Classes resume in X days".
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
            category: "HOLIDAY",
            OR: [
              { endDate: { gte: todayRange.dateOnlyUtc } },
              { resumeDate: { gte: todayRange.dateOnlyUtc } },
            ],
          },
          include: calendarEventInclude,
          orderBy: [{ startDate: "asc" }],
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  // Prefer a HOLIDAY that covers today (or whose resumeDate is in the future), else nearest upcoming
  let activeBreakRow: AcademicCalendarEventWithRelations | null = null;
  if (isBreakMode && breakHolidayRows.length > 0) {
    activeBreakRow =
      breakHolidayRows.find((ev) => {
        const s = formatDateOnlyUtc(ev.startDate);
        const e = formatDateOnlyUtc(ev.endDate);
        const r = ev.resumeDate ? formatDateOnlyUtc(ev.resumeDate) : null;
        return (todayDate >= s && todayDate <= e) || (r !== null && todayDate >= s && todayDate <= r);
      }) ?? breakHolidayRows[0];
  }

  const allLinkedFormIds = [
    ...upcomingRows.map((e) => e.linkedFormId),
    activeBreakRow?.linkedFormId ?? null,
  ].filter((id): id is string => Boolean(id));

  const submittedFormIds = isStudent
    ? await getSubmittedFormIdsForStudent(userId, allLinkedFormIds)
    : new Set<string>();

  const now = new Date();
  return {
    activeBreakEvent: activeBreakRow
      ? toAcademicCalendarEventDto(activeBreakRow, {
          todayRiyadhIso: todayDate,
          submittedFormIds,
          now,
        })
      : null,
    upcomingCalendarEvents: upcomingRows.map((ev) =>
      toAcademicCalendarEventDto(ev, {
        todayRiyadhIso: todayDate,
        submittedFormIds,
        now,
      }),
    ),
  };
}
