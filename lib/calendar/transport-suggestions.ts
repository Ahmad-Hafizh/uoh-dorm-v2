import { addDaysToIsoDate } from "@/lib/schedule/time";
import type { TransportScheduleModeValue } from "@/lib/schedule/transport-config-validation";
import {
  formatHijriUmmAlQura,
  getEffectiveResumeDate,
  getEventStatus,
  type AcademicCalendarCategoryValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";

const MAX_EXPAND_RANGE_DAYS = 62;

/**
 * Expands an inclusive `startDate..endDate` range into Saudi academic days (Sunday..Thursday,
 * UTC day index 0..4), excluding Saudi weekend days (Friday=5, Saturday=6).
 */
export function expandAcademicDaysInRange(startDate: string, endDate: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return [];
  }
  if (endDate < startDate) return [];

  const result: string[] = [];
  let cursor = startDate;
  for (let i = 0; i < MAX_EXPAND_RANGE_DAYS; i++) {
    if (cursor > endDate) break;
    const [y, m, d] = cursor.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..4=Thu, 5=Fri, 6=Sat
    if (dow >= 0 && dow <= 4) {
      result.push(cursor);
    }
    if (cursor === endDate) break;
    cursor = addDaysToIsoDate(cursor, 1);
  }
  return result;
}

export interface CalendarTransportEventInput {
  id: string;
  academicYear: string;
  category: AcademicCalendarCategoryValue;
  titleEn: string;
  titleAr: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  resumeDate?: string | null; // YYYY-MM-DD
  suggestedTransportAction: CalendarTransportActionValue;
  isPublished: boolean;
}

export interface CalendarTransportSuggestion {
  eventId: string;
  action: Exclude<CalendarTransportActionValue, "NONE">;
  titleEn: string;
  titleAr: string;
  category: AcademicCalendarCategoryValue;
  startDate: string;
  endDate: string;
  resumeDate: string | null;
  status: "ACTIVE" | "UPCOMING" | "PAST";
  daysUntilTrigger: number;
  /** Dates (Sun..Thu) that do not yet have a campus-wide override (for `SUSPEND_DAY`). */
  targetDates: string[];
  /** Draft break notice strings (populated for `ENABLE_BREAK_MODE`). */
  suggestedBreakNoticeEn: string | null;
  suggestedBreakNoticeAr: string | null;
}

export function buildSuggestedBreakNotice(event: {
  titleEn: string;
  titleAr: string;
  resumeDate?: string | null;
  category?: string;
  endDate?: string;
  suggestedTransportAction?: string;
}): { en: string; ar: string } {
  const effectiveResume =
    event.resumeDate?.trim() ||
    (event.endDate
      ? getEffectiveResumeDate({
          category: event.category ?? "HOLIDAY",
          endDate: event.endDate,
          resumeDate: event.resumeDate,
          suggestedTransportAction: event.suggestedTransportAction ?? "ENABLE_BREAK_MODE",
        })
      : null);

  if (effectiveResume) {
    const resumeHijriAr = formatHijriUmmAlQura(effectiveResume, "ar");
    const en = `Campus bus service is paused for ${event.titleEn}. Regular classes and bus routes resume on ${effectiveResume}.`;
    const ar = `تتوقف خدمة الحافلات بمناسبة ${event.titleAr}. تُستأنف الدراسة والحافلات بتاريخ ${effectiveResume} (${resumeHijriAr}).`;
    return { en, ar };
  }
  return {
    en: `Campus bus service is paused during ${event.titleEn}.`,
    ar: `تتوقف خدمة الحافلات خلال فترة ${event.titleAr}.`,
  };
}

/**
 * Pure engine that evaluates published AcademicCalendarEvents against the current Riyadh date,
 * active `TransportConfig.activeMode`, and existing `CampusDayOverride` dates to produce
 * actionable, non-redundant transport suggestions for Admin/Staff.
 */
export function computeCalendarTransportSuggestions(params: {
  events: readonly CalendarTransportEventInput[];
  todayRiyadhIso: string;
  activeMode: TransportScheduleModeValue;
  existingOverrideDates: ReadonlySet<string> | readonly string[];
}): CalendarTransportSuggestion[] {
  const { events, todayRiyadhIso, activeMode } = params;
  const overrideDateSet =
    params.existingOverrideDates instanceof Set
      ? params.existingOverrideDates
      : new Set(params.existingOverrideDates);

  const suggestions: CalendarTransportSuggestion[] = [];

  for (const event of events) {
    if (!event.isPublished) continue;

    const effectiveResumeDate = getEffectiveResumeDate(event);
    const timing = getEventStatus(
      {
        startDate: event.startDate,
        endDate: event.endDate,
        resumeDate: effectiveResumeDate,
      },
      todayRiyadhIso,
    );
    const inStartWindow =
      (timing.daysUntilStart >= 0 && timing.daysUntilStart <= 2) || timing.status === "ACTIVE";

    const action = event.suggestedTransportAction;
    let emittedResumeForEvent = false;

    if (action === "SUSPEND_DAY") {
      if (inStartWindow) {
        const academicDates = expandAcademicDaysInRange(event.startDate, event.endDate);
        const missingDates = academicDates.filter((d) => !overrideDateSet.has(d));
        if (missingDates.length > 0) {
          suggestions.push({
            eventId: event.id,
            action: "SUSPEND_DAY",
            titleEn: event.titleEn,
            titleAr: event.titleAr,
            category: event.category,
            startDate: event.startDate,
            endDate: event.endDate,
            resumeDate: effectiveResumeDate,
            status: timing.status,
            daysUntilTrigger: Math.max(0, timing.daysUntilStart),
            targetDates: missingDates,
            suggestedBreakNoticeEn: null,
            suggestedBreakNoticeAr: null,
          });
        }
      }
    } else if (action === "ENABLE_EXAM_MODE") {
      if (activeMode !== "EXAM" && inStartWindow) {
        suggestions.push({
          eventId: event.id,
          action: "ENABLE_EXAM_MODE",
          titleEn: event.titleEn,
          titleAr: event.titleAr,
          category: event.category,
          startDate: event.startDate,
          endDate: event.endDate,
          resumeDate: effectiveResumeDate,
          status: timing.status,
          daysUntilTrigger: Math.max(0, timing.daysUntilStart),
          targetDates: [],
          suggestedBreakNoticeEn: null,
          suggestedBreakNoticeAr: null,
        });
      }
    } else if (action === "ENABLE_BREAK_MODE") {
      if (activeMode !== "BREAK" && inStartWindow) {
        const draftNotice = buildSuggestedBreakNotice({
          ...event,
          resumeDate: effectiveResumeDate,
        });
        suggestions.push({
          eventId: event.id,
          action: "ENABLE_BREAK_MODE",
          titleEn: event.titleEn,
          titleAr: event.titleAr,
          category: event.category,
          startDate: event.startDate,
          endDate: event.endDate,
          resumeDate: effectiveResumeDate,
          status: timing.status,
          daysUntilTrigger: Math.max(0, timing.daysUntilStart),
          targetDates: [],
          suggestedBreakNoticeEn: draftNotice.en,
          suggestedBreakNoticeAr: draftNotice.ar,
        });
      }
    } else if (action === "RESUME_REGULAR") {
      if (activeMode !== "REGULAR" && inStartWindow) {
        emittedResumeForEvent = true;
        suggestions.push({
          eventId: event.id,
          action: "RESUME_REGULAR",
          titleEn: event.titleEn,
          titleAr: event.titleAr,
          category: event.category,
          startDate: event.startDate,
          endDate: event.endDate,
          resumeDate: effectiveResumeDate,
          status: timing.status,
          daysUntilTrigger: Math.max(0, timing.daysUntilStart),
          targetDates: [],
          suggestedBreakNoticeEn: null,
          suggestedBreakNoticeAr: null,
        });
      }
    }

    // Secondary RESUME_REGULAR trigger: when currently in BREAK/EXAM and an active/recent HOLIDAY
    // (or ENABLE_BREAK_MODE) event has an effective resumeDate within 0..2 days from today.
    if (
      !emittedResumeForEvent &&
      activeMode !== "REGULAR" &&
      (event.category === "HOLIDAY" || event.suggestedTransportAction === "ENABLE_BREAK_MODE") &&
      effectiveResumeDate &&
      timing.daysUntilResume !== null &&
      timing.daysUntilResume >= 0 &&
      timing.daysUntilResume <= 2
    ) {
      suggestions.push({
        eventId: event.id,
        action: "RESUME_REGULAR",
        titleEn: event.titleEn,
        titleAr: event.titleAr,
        category: event.category,
        startDate: event.startDate,
        endDate: event.endDate,
        resumeDate: effectiveResumeDate,
        status: timing.status,
        daysUntilTrigger: timing.daysUntilResume,
        targetDates: [],
        suggestedBreakNoticeEn: null,
        suggestedBreakNoticeAr: null,
      });
    }
  }

  return suggestions.sort((a, b) => {
    if (a.daysUntilTrigger !== b.daysUntilTrigger) {
      return a.daysUntilTrigger - b.daysUntilTrigger;
    }
    return a.startDate.localeCompare(b.startDate);
  });
}
