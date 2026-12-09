import type {
  AcademicCalendarCategoryValue,
  CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";
import type { AcademicCalendarEventDto } from "@/lib/server/calendar";

export interface CalendarListResponse {
  events: AcademicCalendarEventDto[];
  academicYears: string[];
  activeTerm: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  } | null;
  todayDate: string;
}

export const CATEGORY_LABEL_KEY: Record<AcademicCalendarCategoryValue, string> = {
  HOLIDAY: "cal_cat_holiday",
  DEADLINE: "cal_cat_deadline",
  EXAM_PERIOD: "cal_cat_exam_period",
  MILESTONE: "cal_cat_milestone",
  DORM_EVENT: "cal_cat_dorm_event",
};

export const TRANSPORT_ACTION_LABEL_KEY: Record<CalendarTransportActionValue, string> = {
  NONE: "cal_ta_none",
  SUSPEND_DAY: "cal_ta_suspend_day",
  ENABLE_EXAM_MODE: "cal_ta_enable_exam_mode",
  ENABLE_BREAK_MODE: "cal_ta_enable_break_mode",
  RESUME_REGULAR: "cal_ta_resume_regular",
};

export const CATEGORY_STYLE: Record<
  AcademicCalendarCategoryValue,
  {
    badge: string;
    dot: string;
    accentBorder: string;
  }
> = {
  HOLIDAY: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dot: "bg-emerald-500",
    accentBorder: "border-s-emerald-500",
  },
  DEADLINE: {
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    dot: "bg-amber-500",
    accentBorder: "border-s-amber-500",
  },
  EXAM_PERIOD: {
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    dot: "bg-rose-500",
    accentBorder: "border-s-rose-500",
  },
  MILESTONE: {
    badge: "border-blue-200 bg-blue-50 text-primary",
    dot: "bg-primary",
    accentBorder: "border-s-primary",
  },
  DORM_EVENT: {
    badge: "border-sky-200 bg-sky-50 text-sky-700",
    dot: "bg-sky-500",
    accentBorder: "border-s-sky-500",
  },
};

export function formatGregorianDate(isoDate: string, lang: "en" | "ar", withWeekday = false): string {
  const dt = new Date(`${isoDate}T12:00:00+03:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    timeZone: "Asia/Riyadh",
    ...(withWeekday ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

export function formatGregorianShortRange(
  startDate: string,
  endDate: string,
  lang: "en" | "ar",
): string {
  const startDt = new Date(`${startDate}T12:00:00+03:00`);
  const endDt = new Date(`${endDate}T12:00:00+03:00`);
  if (Number.isNaN(startDt.getTime())) return startDate;

  const locale = lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US";
  if (!endDate || endDate === startDate || Number.isNaN(endDt.getTime())) {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Riyadh",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(startDt);
  }

  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  const startStr = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Riyadh",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" as const }),
  }).format(startDt);
  const endStr = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Riyadh",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(endDt);

  return `${startStr} – ${endStr}`;
}

export function formatMonthGroupLabel(yearMonth: string, lang: "en" | "ar"): string {
  const dt = new Date(`${yearMonth}-15T12:00:00+03:00`);
  if (Number.isNaN(dt.getTime())) return yearMonth;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    timeZone: "Asia/Riyadh",
    month: "long",
    year: "numeric",
  }).format(dt);
}

export function formatResumeDayShort(isoDate: string, lang: "en" | "ar"): string {
  const dt = new Date(`${isoDate}T12:00:00+03:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export function isExternalHttpsUrl(url: string | null | undefined): boolean {
  return Boolean(url && /^https:\/\//i.test(url.trim()));
}
