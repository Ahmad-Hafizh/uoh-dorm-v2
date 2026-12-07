export const SAUDI_ACADEMIC_DAYS = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
] as const;

export const ALL_DAYS = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

export type SaudiAcademicDay = (typeof SAUDI_ACADEMIC_DAYS)[number];
export type ScheduleDayOfWeek = (typeof ALL_DAYS)[number];

export const DAY_ORDER: Record<ScheduleDayOfWeek, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

export const LONG_GAP_THRESHOLD_MINUTES = 180;

const ONLINE_SCHEDULE_ENTRY_RE = /\bonline\b|blackboard|عن\s*بعد|بلاك\s*بورد/i;

/**
 * Returns `true` for remote/online sessions — either explicitly flagged (`entry.isOnline === true`)
 * or carrying an online location marker (e.g. `Online`, `Online - Blackboard`, `عن بعد`) —
 * that do not require dormitory bus transportation. Safe to import from Client & Server components.
 */
export function isOnlineScheduleEntry(entry: {
  isOnline?: boolean | null;
  campus?: string | null;
  building?: string | null;
  room?: string | null;
}): boolean {
  if (entry.isOnline === true) return true;
  return (
    (typeof entry.campus === "string" && ONLINE_SCHEDULE_ENTRY_RE.test(entry.campus)) ||
    (typeof entry.building === "string" && ONLINE_SCHEDULE_ENTRY_RE.test(entry.building)) ||
    (typeof entry.room === "string" && ONLINE_SCHEDULE_ENTRY_RE.test(entry.room))
  );
}

/** Returns today's calendar date (`YYYY-MM-DD`) in `Asia/Riyadh` (UTC+3). */
export function getRiyadhTodayIsoDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/** Adds signed calendar days to a `YYYY-MM-DD` string using UTC calendar arithmetic. */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns the nearest date (`YYYY-MM-DD`, today or upcoming within 0..6 days)
 * in `Asia/Riyadh` whose weekday matches `targetDay`.
 */
export function getNextOccurrenceDateInRiyadh(
  targetDay: ScheduleDayOfWeek,
  fromIso?: string,
): string {
  const baseIso = fromIso ?? getRiyadhTodayIsoDate();
  const [y, m, d] = baseIso.split("-").map(Number);
  const baseUtcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  const targetIdx = DAY_ORDER[targetDay];
  const delta = (targetIdx - baseUtcDay + 7) % 7;
  return addDaysToIsoDate(baseIso, delta);
}

/** Formats a minute-of-day integer (0..1440) into 24-hour "HH:MM" (e.g. 480 -> "08:00"). */
export function formatMinuteTo24h(minute: number): string {
  if (!Number.isInteger(minute) || minute < 0 || minute > 1440) {
    throw new RangeError(`Invalid minute of day: ${minute}`);
  }
  const hours = Math.floor(minute / 60);
  const mins = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/** Parses a 24-hour "HH:MM" (or "H:MM") string into minute-of-day (0..1440). */
export function parseTime24hToMinute(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    throw new Error(`Invalid 24-hour time format: "${hhmm}"`);
  }
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours === 24 && mins === 0) {
    return 1440;
  }
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    throw new RangeError(`Out-of-range 24-hour time: "${hhmm}"`);
  }
  return hours * 60 + mins;
}

export interface CreditEntryLike {
  crn?: string | null;
  creditHours?: number | null;
}

/**
 * Computes total unique credit hours for a schedule.
 * Entries sharing the same non-empty CRN are counted only once (e.g. a 4-credit course
 * meeting twice a week counts as 4 credits, not 8). Entries without a CRN are summed directly.
 * Returns null if no entry specifies credit hours.
 */
export function computeUniqueTotalCredits(entries: readonly CreditEntryLike[]): number | null {
  const crnCredits = new Map<string, number>();
  let unkeyedTotal = 0;
  let hasAnyCredit = false;

  for (const entry of entries) {
    const credits = entry.creditHours;
    if (typeof credits !== "number" || !Number.isFinite(credits) || credits < 0) {
      continue;
    }
    hasAnyCredit = true;
    const normalizedCrn = entry.crn?.trim();
    if (normalizedCrn) {
      if (!crnCredits.has(normalizedCrn)) {
        crnCredits.set(normalizedCrn, credits);
      }
    } else {
      unkeyedTotal += credits;
    }
  }

  if (!hasAnyCredit) {
    return null;
  }

  let total = unkeyedTotal;
  for (const credits of crnCredits.values()) {
    total += credits;
  }
  return Math.round(total * 100) / 100;
}

export interface ScheduleTimeEntryLike {
  id?: string;
  dayOfWeek: ScheduleDayOfWeek;
  startMinute: number;
  endMinute: number;
  courseName?: string;
  courseCode?: string | null;
}

export interface ScheduleOverlap {
  indexA: number;
  indexB: number;
  entryIdA?: string;
  entryIdB?: string;
  dayOfWeek: ScheduleDayOfWeek;
  overlapStartMinute: number;
  overlapEndMinute: number;
  courseA?: string;
  courseB?: string;
}

/**
 * Detects strictly overlapping entry pairs on the same day of week.
 * Back-to-back sessions (endMinute === next.startMinute) are not overlaps.
 */
export function detectScheduleOverlaps(
  entries: readonly ScheduleTimeEntryLike[],
): ScheduleOverlap[] {
  const overlaps: ScheduleOverlap[] = [];

  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (a.startMinute < b.endMinute && b.startMinute < a.endMinute) {
        overlaps.push({
          indexA: i,
          indexB: j,
          ...(a.id ? { entryIdA: a.id } : {}),
          ...(b.id ? { entryIdB: b.id } : {}),
          dayOfWeek: a.dayOfWeek,
          overlapStartMinute: Math.max(a.startMinute, b.startMinute),
          overlapEndMinute: Math.min(a.endMinute, b.endMinute),
          ...(a.courseName ? { courseA: a.courseName } : {}),
          ...(b.courseName ? { courseB: b.courseName } : {}),
        });
      }
    }
  }

  return overlaps;
}

/** Sorts entries in Saudi week order (SUNDAY..SATURDAY), then by startMinute asc, endMinute asc. */
export function sortScheduleEntries<T extends ScheduleTimeEntryLike>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const dayDiff = DAY_ORDER[a.dayOfWeek] - DAY_ORDER[b.dayOfWeek];
    if (dayDiff !== 0) return dayDiff;
    if (a.startMinute !== b.startMinute) return a.startMinute - b.startMinute;
    return a.endMinute - b.endMinute;
  });
}

export interface DailyScheduleSummary {
  dayOfWeek: SaudiAcademicDay;
  entryCount: number;
  earliestStartMinute: number | null;
  latestEndMinute: number | null;
  maxGapMinutes: number;
  hasLongGap: boolean;
}

/**
 * Computes per-day transport & gap summaries for Saudi academic days (SUNDAY..THURSDAY).
 * `hasLongGap` is true when any idle gap between sessions is >= 180 minutes.
 */
export function computeDailySummaries(
  entries: readonly ScheduleTimeEntryLike[],
): DailyScheduleSummary[] {
  const byDay = new Map<SaudiAcademicDay, ScheduleTimeEntryLike[]>();
  for (const day of SAUDI_ACADEMIC_DAYS) {
    byDay.set(day, []);
  }
  for (const entry of entries) {
    const list = byDay.get(entry.dayOfWeek as SaudiAcademicDay);
    if (list) {
      list.push(entry);
    }
  }

  return SAUDI_ACADEMIC_DAYS.map((dayOfWeek) => {
    const dayEntries = (byDay.get(dayOfWeek) ?? []).sort((a, b) =>
      a.startMinute !== b.startMinute ? a.startMinute - b.startMinute : a.endMinute - b.endMinute,
    );

    if (dayEntries.length === 0) {
      return {
        dayOfWeek,
        entryCount: 0,
        earliestStartMinute: null,
        latestEndMinute: null,
        maxGapMinutes: 0,
        hasLongGap: false,
      };
    }

    const earliestStartMinute = dayEntries[0].startMinute;
    let latestEndMinute = dayEntries[0].endMinute;
    let maxGapMinutes = 0;
    let runningMaxEnd = dayEntries[0].endMinute;

    for (let i = 1; i < dayEntries.length; i++) {
      const current = dayEntries[i];
      if (current.startMinute > runningMaxEnd) {
        const gap = current.startMinute - runningMaxEnd;
        if (gap > maxGapMinutes) {
          maxGapMinutes = gap;
        }
      }
      if (current.endMinute > runningMaxEnd) {
        runningMaxEnd = current.endMinute;
      }
      if (current.endMinute > latestEndMinute) {
        latestEndMinute = current.endMinute;
      }
    }

    return {
      dayOfWeek,
      entryCount: dayEntries.length,
      earliestStartMinute,
      latestEndMinute,
      maxGapMinutes,
      hasLongGap: maxGapMinutes >= LONG_GAP_THRESHOLD_MINUTES,
    };
  });
}
