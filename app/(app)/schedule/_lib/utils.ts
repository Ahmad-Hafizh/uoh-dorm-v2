import { z } from "zod";
import {
  ALL_DAYS,
  DAY_ORDER,
  formatMinuteTo24h,
  parseTime24hToMinute,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  normalizeCourseCode,
  SCHEDULE_SESSION_TYPES,
  type ScheduleEntryInput,
} from "@/lib/schedule/validation";
import type { EditableScheduleRow, ManualEntryFormValues, ScheduleEntryDto } from "./types";

export const DAY_LABEL_KEYS: Record<ScheduleDayOfWeek, { full: string; short: string }> = {
  SUNDAY: { full: "sched_day_sunday", short: "sched_day_sun" },
  MONDAY: { full: "sched_day_monday", short: "sched_day_mon" },
  TUESDAY: { full: "sched_day_tuesday", short: "sched_day_tue" },
  WEDNESDAY: { full: "sched_day_wednesday", short: "sched_day_wed" },
  THURSDAY: { full: "sched_day_thursday", short: "sched_day_thu" },
  FRIDAY: { full: "sched_day_friday", short: "sched_day_fri" },
  SATURDAY: { full: "sched_day_saturday", short: "sched_day_sat" },
};

export const SESSION_TYPE_KEYS: Record<
  (typeof SCHEDULE_SESSION_TYPES)[number],
  { full: string; short: string }
> = {
  LECTURE: { full: "sched_type_lecture", short: "sched_type_lecture_short" },
  LABORATORY: { full: "sched_type_laboratory", short: "sched_type_laboratory_short" },
  TUTORIAL: { full: "sched_type_tutorial", short: "sched_type_tutorial_short" },
  OTHER: { full: "sched_type_other", short: "sched_type_other_short" },
};

export interface ColorPreset {
  id: string;
  bg: string;
  border: string;
  text: string;
  badge: string;
  swatch: string;
}

export const ENTRY_COLOR_PRESETS: ColorPreset[] = [
  {
    id: "blue",
    bg: "bg-blue-50/90 hover:bg-blue-100/80",
    border: "border-blue-200",
    text: "text-blue-950",
    badge: "bg-blue-100 text-blue-800",
    swatch: "bg-blue-500",
  },
  {
    id: "emerald",
    bg: "bg-emerald-50/90 hover:bg-emerald-100/80",
    border: "border-emerald-200",
    text: "text-emerald-950",
    badge: "bg-emerald-100 text-emerald-800",
    swatch: "bg-emerald-500",
  },
  {
    id: "sky",
    bg: "bg-sky-50/90 hover:bg-sky-100/80",
    border: "border-sky-200",
    text: "text-sky-950",
    badge: "bg-sky-100 text-sky-800",
    swatch: "bg-sky-500",
  },
  {
    id: "amber",
    bg: "bg-amber-50/90 hover:bg-amber-100/80",
    border: "border-amber-200",
    text: "text-amber-950",
    badge: "bg-amber-100 text-amber-800",
    swatch: "bg-amber-500",
  },
  {
    id: "violet",
    bg: "bg-violet-50/90 hover:bg-violet-100/80",
    border: "border-violet-200",
    text: "text-violet-950",
    badge: "bg-violet-100 text-violet-800",
    swatch: "bg-violet-500",
  },
  {
    id: "rose",
    bg: "bg-rose-50/90 hover:bg-rose-100/80",
    border: "border-rose-200",
    text: "text-rose-950",
    badge: "bg-rose-100 text-rose-800",
    swatch: "bg-rose-500",
  },
];

export function resolveEntryColor(
  explicitColor: string | null | undefined,
  seedKey: string,
): ColorPreset {
  if (explicitColor) {
    const found = ENTRY_COLOR_PRESETS.find((p) => p.id === explicitColor);
    if (found) return found;
  }
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  return ENTRY_COLOR_PRESETS[hash % ENTRY_COLOR_PRESETS.length];
}

// ─── Form Validation & Custom Zod Resolver ──────────────────────────────────

const TIME_24H_RE = /^([01]?\d|2[0-3]):[0-5]\d$|^24:00$/;

export const manualEntryFormSchema = z
  .object({
    courseName: z.string().trim().min(1, "sched_err_course_name_required").max(200),
    courseCode: z.string().trim().max(32),
    crn: z.string().trim().max(20),
    section: z.string().trim().max(20),
    creditHours: z
      .string()
      .trim()
      .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 30), {
        message: "sched_err_credits_invalid",
      }),
    sessionType: z.enum(SCHEDULE_SESSION_TYPES),
    dayOfWeek: z.enum(ALL_DAYS),
    startTime: z.string().trim().regex(TIME_24H_RE, "sched_err_time_invalid"),
    endTime: z.string().trim().regex(TIME_24H_RE, "sched_err_time_invalid"),
    building: z.string().trim().max(80),
    room: z.string().trim().max(40),
    campus: z.string().trim().max(80),
    isOnline: z.boolean(),
    instructor: z.string().trim().max(200),
    color: z.string().trim().max(32),
  })
  .refine(
    (d) => {
      if (!TIME_24H_RE.test(d.startTime) || !TIME_24H_RE.test(d.endTime)) return true;
      return parseTime24hToMinute(d.endTime) > parseTime24hToMinute(d.startTime);
    },
    { message: "sched_err_end_after_start", path: ["endTime"] },
  );

export const customZodResolver =
  <T extends Record<string, unknown>>(schema: z.ZodType<T>) =>
  async (data: T) => {
    const result = schema.safeParse(data);
    if (result.success) {
      return { values: result.data, errors: {} };
    }
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? "root");
      if (!errors[field]) {
        errors[field] = { type: issue.code, message: issue.message };
      }
    }
    return { values: {}, errors };
  };

export function dtoToUpsertEntry(entry: ScheduleEntryDto): ScheduleEntryInput {
  return {
    crn: entry.crn,
    courseCode: entry.courseCode,
    section: entry.section,
    courseName: entry.courseName,
    creditHours: entry.creditHours,
    sessionType: entry.sessionType,
    dayOfWeek: entry.dayOfWeek,
    startMinute: entry.startMinute,
    endMinute: entry.endMinute,
    campus: entry.campus,
    building: entry.building,
    room: entry.room,
    isOnline: Boolean(entry.isOnline),
    instructor: entry.instructor,
    color: entry.color,
  };
}

export function manualValuesToUpsertEntry(values: ManualEntryFormValues): ScheduleEntryInput {
  const startMinute = parseTime24hToMinute(values.startTime);
  const endMinute = parseTime24hToMinute(values.endTime);
  const creditsNum = values.creditHours.trim() === "" ? null : Number(values.creditHours.trim());

  return {
    crn: values.crn.trim() || null,
    courseCode: values.courseCode.trim() ? normalizeCourseCode(values.courseCode) : null,
    section: values.section.trim() || null,
    courseName: values.courseName.trim(),
    creditHours: creditsNum !== null && Number.isFinite(creditsNum) ? creditsNum : null,
    sessionType: values.sessionType,
    dayOfWeek: values.dayOfWeek,
    startMinute,
    endMinute,
    campus: values.campus.trim() || null,
    building: values.building.trim() || null,
    room: values.room.trim() || null,
    isOnline: Boolean(values.isOnline),
    instructor: values.instructor.trim() || null,
    color: values.color.trim() || null,
  };
}

export function validateEditableRow(row: EditableScheduleRow): {
  valid: boolean;
  missingDay: boolean;
  invalidTime: boolean;
  missingName: boolean;
} {
  const missingName = row.courseName.trim().length === 0;
  const missingDay = !row.dayOfWeek;
  let invalidTime = true;
  if (TIME_24H_RE.test(row.startTime.trim()) && TIME_24H_RE.test(row.endTime.trim())) {
    const start = parseTime24hToMinute(row.startTime.trim());
    const end = parseTime24hToMinute(row.endTime.trim());
    invalidTime = !(start >= 0 && start < 1440 && end > start && end <= 1440);
  }
  return {
    valid: !missingName && !missingDay && !invalidTime,
    missingDay,
    invalidTime,
    missingName,
  };
}

export function editableRowToUpsertEntry(row: EditableScheduleRow): ScheduleEntryInput {
  const creditsStr = row.creditHours.trim();
  const parsedCredits = creditsStr === "" ? null : Number(creditsStr);
  return {
    crn: row.crn.trim() || null,
    courseCode: row.courseCode.trim() ? normalizeCourseCode(row.courseCode) : null,
    section: row.section.trim() || null,
    courseName: row.courseName.trim(),
    creditHours:
      parsedCredits !== null && Number.isFinite(parsedCredits) && parsedCredits >= 0
        ? parsedCredits
        : null,
    sessionType: row.sessionType,
    dayOfWeek: row.dayOfWeek as ScheduleDayOfWeek,
    startMinute: parseTime24hToMinute(row.startTime.trim()),
    endMinute: parseTime24hToMinute(row.endTime.trim()),
    campus: row.campus.trim() || null,
    building: row.building.trim() || null,
    room: row.room.trim() || null,
    isOnline: Boolean(row.isOnline),
    instructor: row.instructor.trim() || null,
    color: row.color.trim() || null,
  };
}

/** Formats an ISO calendar date (`YYYY-MM-DD`) into a short localized month+day (e.g. "Dec 8" / "8 ديسمبر"). */
export function formatShortMonthDay(isoDate: string, lang: "ar" | "en"): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-nu-latn" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

// ─── Asia/Riyadh Live Clock & Current/Next Class Resolution ─────────────────

const WEEKDAY_SHORT_TO_ENUM: Record<string, ScheduleDayOfWeek> = {
  Sun: "SUNDAY",
  Mon: "MONDAY",
  Tue: "TUESDAY",
  Wed: "WEDNESDAY",
  Thu: "THURSDAY",
  Fri: "FRIDAY",
  Sat: "SATURDAY",
};

export interface RiyadhClock {
  dayOfWeek: ScheduleDayOfWeek;
  minuteOfDay: number;
  timeText: string;
}

/** Reads the current weekday and minute-of-day strictly in the `Asia/Riyadh` timezone. */
export function getRiyadhNow(date: Date = new Date()): RiyadhClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const weekdayPart = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const dayOfWeek = WEEKDAY_SHORT_TO_ENUM[weekdayPart] ?? "SUNDAY";
  const minuteOfDay = hour * 60 + minute;

  return {
    dayOfWeek,
    minuteOfDay,
    timeText: formatMinuteTo24h(minuteOfDay),
  };
}

export interface ClassLikeForWidget {
  id: string;
  courseCode: string | null;
  courseName: string;
  sessionType: string;
  dayOfWeek: ScheduleDayOfWeek;
  startMinute: number;
  endMinute: number;
  building: string | null;
  room: string | null;
  instructor?: string | null;
}

export type LiveClassStatus<T extends ClassLikeForWidget> =
  | { kind: "in_progress"; entry: T; minutesRemaining: number }
  | { kind: "upcoming_today"; entry: T; minutesUntil: number }
  | { kind: "next_day"; entry: T; daysAhead: number }
  | { kind: "none" };

/**
 * Resolves the active ("In Progress") class, next upcoming class today, or first class on the
 * next scheduled academic day relative to `Asia/Riyadh` time.
 */
export function resolveCurrentOrNextClass<T extends ClassLikeForWidget>(
  entries: readonly T[],
  now: RiyadhClock,
): LiveClassStatus<T> {
  if (entries.length === 0) return { kind: "none" };

  const todayEntries = entries
    .filter((e) => e.dayOfWeek === now.dayOfWeek)
    .sort((a, b) => a.startMinute - b.startMinute);

  const inProgress = todayEntries.find(
    (e) => now.minuteOfDay >= e.startMinute && now.minuteOfDay < e.endMinute,
  );
  if (inProgress) {
    return {
      kind: "in_progress",
      entry: inProgress,
      minutesRemaining: Math.max(1, inProgress.endMinute - now.minuteOfDay),
    };
  }

  const upcomingToday = todayEntries.find((e) => e.startMinute > now.minuteOfDay);
  if (upcomingToday) {
    return {
      kind: "upcoming_today",
      entry: upcomingToday,
      minutesUntil: Math.max(1, upcomingToday.startMinute - now.minuteOfDay),
    };
  }

  // Find the earliest class on the soonest upcoming day of week (1..7 days ahead)
  const todayIdx = DAY_ORDER[now.dayOfWeek];
  for (let offset = 1; offset <= 7; offset++) {
    const targetDay = ALL_DAYS[(todayIdx + offset) % 7];
    const dayClasses = entries
      .filter((e) => e.dayOfWeek === targetDay)
      .sort((a, b) => a.startMinute - b.startMinute);
    if (dayClasses.length > 0) {
      return {
        kind: "next_day",
        entry: dayClasses[0],
        daysAhead: offset,
      };
    }
  }

  return { kind: "none" };
}

export function formatDurationShort(totalMinutes: number, lang: "ar" | "en"): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === "ar") {
    if (h > 0 && m > 0) return `${h} س ${m} د`;
    if (h > 0) return `${h} س`;
    return `${m} دقيقة`;
  }
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
