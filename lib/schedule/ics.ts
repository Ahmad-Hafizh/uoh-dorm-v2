import { isOnlineScheduleEntry, type ScheduleDayOfWeek } from "@/lib/schedule/time";

export interface IcsScheduleEntry {
  id?: string;
  crn?: string | null;
  courseCode?: string | null;
  section?: string | null;
  courseName: string;
  sessionType?: string | null;
  dayOfWeek: ScheduleDayOfWeek;
  startMinute: number;
  endMinute: number;
  campus?: string | null;
  building?: string | null;
  room?: string | null;
  isOnline?: boolean | null;
  instructor?: string | null;
  updatedAt?: string | Date | null;
}

export interface BuildScheduleIcsParams {
  termName?: string | null;
  termCode?: string | null;
  termStartDate?: string | Date | null;
  termEndDate?: string | Date | null;
  entries: readonly IcsScheduleEntry[];
  enableAlarm?: boolean;
  reminderMinutes?: number;
  includeOnline?: boolean;
  includeDetails?: boolean;
}

export interface BuildScheduleIcsResult {
  ics: string;
  exportedCount: number;
  excludedOnlineCount: number;
}

const BYDAY_MAP: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "SU",
  MONDAY: "MO",
  TUESDAY: "TU",
  WEDNESDAY: "WE",
  THURSDAY: "TH",
  FRIDAY: "FR",
  SATURDAY: "SA",
};

const JS_DAY_INDEX: Record<ScheduleDayOfWeek, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

const CRLF = "\r\n";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Folds an iCalendar content line to <= 75 UTF-8 octets per RFC 5545 Section 3.1
 * without splitting multi-byte UTF-8 characters (such as Arabic script).
 */
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (currentBytes + charBytes > limit && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = charBytes;
      limit = 74; // Account for leading single-space continuation octet
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join(`${CRLF} `);
}

interface CalendarDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

function getTodayInRiyadh(): CalendarDateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "1");
  return { year, month, day };
}

function parseDateParts(input: string | Date | null | undefined): CalendarDateParts | null {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return {
      year: input.getUTCFullYear(),
      month: input.getUTCMonth() + 1,
      day: input.getUTCDate(),
    };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function addDays(base: CalendarDateParts, deltaDays: number): CalendarDateParts {
  const d = new Date(Date.UTC(base.year, base.month - 1, base.day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

function formatLocalDateTime(date: CalendarDateParts, minuteOfDay: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(minuteOfDay)));
  if (clamped === 1440) {
    const next = addDays(date, 1);
    return `${next.year}${pad2(next.month)}${pad2(next.day)}T000000`;
  }
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${date.year}${pad2(date.month)}${pad2(date.day)}T${pad2(h)}${pad2(m)}00`;
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/** Finds the first calendar date on or after `anchor` matching `targetDay`. */
function firstOccurrenceOnOrAfter(
  anchor: CalendarDateParts,
  targetDay: ScheduleDayOfWeek,
): CalendarDateParts {
  const anchorUtc = new Date(Date.UTC(anchor.year, anchor.month - 1, anchor.day));
  const currentDow = anchorUtc.getUTCDay();
  const targetDow = JS_DAY_INDEX[targetDay];
  const offset = (targetDow - currentDow + 7) % 7;
  return addDays(anchor, offset);
}

function compareDateParts(a: CalendarDateParts, b: CalendarDateParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function resolveSequence(updatedAt: string | Date | null | undefined): number {
  if (!updatedAt) return 0;
  const dt = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  if (Number.isNaN(dt.getTime())) return 0;
  const sec = Math.floor(dt.getTime() / 1000);
  return sec >= 0 && sec <= 2_147_483_647 ? sec : 0;
}

/**
 * Generates an RFC 5545 iCalendar (`.ics`) document and export counts for a student's class schedule
 * anchored to `Asia/Riyadh` with deterministic UIDs, `SEQUENCE`, optional `VALARM`, and online filtering.
 */
export function buildScheduleIcsWithStats(params: BuildScheduleIcsParams): BuildScheduleIcsResult {
  const enableAlarm = params.enableAlarm ?? true;
  const includeOnline = params.includeOnline ?? true;
  const includeDetails = params.includeDetails ?? true;
  const reminderMinutes =
    typeof params.reminderMinutes === "number" &&
    Number.isFinite(params.reminderMinutes) &&
    params.reminderMinutes >= 0
      ? Math.round(params.reminderMinutes)
      : 15;

  const anchorDate = parseDateParts(params.termStartDate) ?? getTodayInRiyadh();
  const endDate = parseDateParts(params.termEndDate);
  const dtstamp = formatUtcStamp(new Date());
  const calName = params.termName
    ? `UoH Class Schedule — ${params.termName}`
    : "UoH Class Schedule";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UoH Dormitory//Class Schedule v2//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    "X-WR-TIMEZONE:Asia/Riyadh",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Riyadh",
    "X-LIC-LOCATION:Asia/Riyadh",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0300",
    "TZOFFSETTO:+0300",
    "TZNAME:AST",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  let exportedCount = 0;
  let excludedOnlineCount = 0;

  params.entries.forEach((entry, idx) => {
    const isOnline = isOnlineScheduleEntry(entry);
    if (!includeOnline && isOnline) {
      excludedOnlineCount++;
      return;
    }

    exportedCount++;
    const firstDate = firstOccurrenceOnOrAfter(anchorDate, entry.dayOfWeek);
    const dtStart = formatLocalDateTime(firstDate, entry.startMinute);
    const dtEnd = formatLocalDateTime(firstDate, entry.endMinute);
    const byDay = BYDAY_MAP[entry.dayOfWeek];

    let rrule = `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`;
    if (endDate && compareDateParts(endDate, firstDate) >= 0) {
      // End of day in Asia/Riyadh (+03:00) is 20:59:59 UTC on the same date
      rrule += `;UNTIL=${endDate.year}${pad2(endDate.month)}${pad2(endDate.day)}T205959Z`;
    } else {
      rrule += ";COUNT=16";
    }

    const baseSummary = entry.courseCode
      ? `${entry.courseCode} — ${entry.courseName}`
      : entry.courseName;
    const summary = isOnline ? `[Online] ${baseSummary}` : baseSummary;

    const locationParts = [entry.building, entry.room].filter(
      (v): v is string => Boolean(v && v.trim()),
    );
    const location = locationParts.join(" · ");

    const descLines: string[] = [];
    if (includeDetails) {
      if (entry.crn) descLines.push(`CRN: ${entry.crn}`);
      if (entry.section) descLines.push(`Section: ${entry.section}`);
      if (entry.sessionType) descLines.push(`Type: ${entry.sessionType}`);
      if (entry.instructor) descLines.push(`Instructor: ${entry.instructor}`);
      if (entry.campus) descLines.push(`Campus: ${entry.campus}`);
    }

    const cleanId = entry.id ? entry.id.replace(/[^A-Za-z0-9_-]+/g, "") : "";
    const uid = cleanId
      ? `uoh-dorm-entry-${cleanId}@uoh-dorm.local`
      : `uoh-dorm-entry-${entry.dayOfWeek.toLowerCase()}-${entry.startMinute}-${idx + 1}@uoh-dorm.local`;
    const sequence = resolveSequence(entry.updatedAt);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`SEQUENCE:${sequence}`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;TZID=Asia/Riyadh:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Riyadh:${dtEnd}`);
    lines.push(rrule);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (location) {
      lines.push(`LOCATION:${escapeIcsText(location)}`);
    }
    if (descLines.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descLines.join("\n"))}`);
    }
    if (enableAlarm) {
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push(`TRIGGER:-PT${reminderMinutes}M`);
      lines.push(`DESCRIPTION:${escapeIcsText(`Upcoming class: ${summary}`)}`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");

  return {
    ics: lines.map(foldIcsLine).join(CRLF) + CRLF,
    exportedCount,
    excludedOnlineCount,
  };
}

/**
 * Generates an RFC 5545 iCalendar (`.ics`) string for a student's class schedule.
 */
export function buildScheduleIcs(params: BuildScheduleIcsParams): string {
  return buildScheduleIcsWithStats(params).ics;
}

/** Triggers a browser download of the generated `.ics` calendar file and returns export stats. */
export function downloadScheduleIcs(
  params: BuildScheduleIcsParams,
  filename?: string,
): { exportedCount: number; excludedOnlineCount: number } {
  const { ics, exportedCount, excludedOnlineCount } = buildScheduleIcsWithStats(params);
  if (exportedCount === 0) {
    return { exportedCount: 0, excludedOnlineCount };
  }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const safeCode = (params.termCode ?? "schedule").replace(/[^A-Za-z0-9_-]+/g, "-");
  const outName = filename ?? `uoh-schedule-${safeCode}.ics`;

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = outName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { exportedCount, excludedOnlineCount };
}

// ─── Final Exams Single-Date iCalendar (`.ics`) Export ───────────────────────

export interface IcsExamEntry {
  courseCode: string;
  normalizedCourseCode?: string | null;
  courseName: string;
  examDate: string; // YYYY-MM-DD
  startMinute: number;
  endMinute: number;
  building?: string | null;
  room?: string | null;
  isOnline?: boolean;
  slotType?: "REGULAR" | "TAARUDH" | null;
  faculty?: string | null;
  notes?: string | null;
}

export interface BuildExamsIcsParams {
  termName?: string | null;
  termCode?: string | null;
  exams: readonly IcsExamEntry[];
  enableAlarm?: boolean;
  reminderMinutes?: number; // e.g. 15, 60, 1440 (1 day)
  includeOnline?: boolean;
}

/**
 * Generates an RFC 5545 iCalendar (`.ics`) document for a student's Final Exams:
 * - Single-date `VEVENT`s in `Asia/Riyadh` (no `RRULE`)
 * - Deterministic UID `uoh-dorm-exam-${term}-${courseCode}@uoh-dorm.local`
 * - Optional `VALARM` (`-PT15M`, `-PT60M`, `-P1D`)
 * - Optional filtering of online exams
 */
export function buildExamsIcsWithStats(params: BuildExamsIcsParams): BuildScheduleIcsResult {
  const enableAlarm = params.enableAlarm ?? true;
  const includeOnline = params.includeOnline ?? true;
  const reminderMinutes =
    typeof params.reminderMinutes === "number" &&
    Number.isFinite(params.reminderMinutes) &&
    params.reminderMinutes >= 0
      ? Math.round(params.reminderMinutes)
      : 60;

  const dtstamp = formatUtcStamp(new Date());
  const calName = params.termName
    ? `UoH Final Exams — ${params.termName}`
    : "UoH Final Exams";
  const safeTerm = (params.termCode ?? "term").replace(/[^A-Za-z0-9_-]+/g, "-").toLowerCase();

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UoH Dormitory//Final Exams v2//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    "X-WR-TIMEZONE:Asia/Riyadh",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Riyadh",
    "X-LIC-LOCATION:Asia/Riyadh",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0300",
    "TZOFFSETTO:+0300",
    "TZNAME:AST",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  let exportedCount = 0;
  let excludedOnlineCount = 0;

  params.exams.forEach((exam, idx) => {
    const isOnline = Boolean(exam.isOnline);
    if (!includeOnline && isOnline) {
      excludedOnlineCount++;
      return;
    }

    const dateParts = parseDateParts(exam.examDate);
    if (!dateParts) return;

    exportedCount++;
    const dtStart = formatLocalDateTime(dateParts, exam.startMinute);
    const dtEnd = formatLocalDateTime(dateParts, exam.endMinute);

    const baseTitle = exam.courseCode
      ? `${exam.courseCode} — ${exam.courseName}`
      : exam.courseName;
    const summary = isOnline ? `[Online Exam] ${baseTitle}` : `Exam: ${baseTitle}`;

    const locationParts = [exam.building, exam.room].filter(
      (v): v is string => Boolean(v && v.trim()),
    );
    const location = isOnline ? "Online" : locationParts.join(" · ");

    const descLines: string[] = [];
    if (exam.slotType === "TAARUDH") {
      descLines.push("Slot: Conflict / Ta'arudh");
    }
    if (exam.faculty) descLines.push(`Faculty: ${exam.faculty}`);
    if (location) descLines.push(`Location: ${location}`);
    if (exam.notes) descLines.push(`Notes: ${exam.notes}`);

    const cleanCode = (exam.normalizedCourseCode || exam.courseCode || "")
      .replace(/[^A-Za-z0-9_-]+/g, "")
      .toLowerCase();
    const uid = cleanCode
      ? `uoh-dorm-exam-${safeTerm}-${cleanCode}@uoh-dorm.local`
      : `uoh-dorm-exam-${safeTerm}-${exam.examDate}-${idx + 1}@uoh-dorm.local`;

    const trigger =
      reminderMinutes >= 1440 && reminderMinutes % 1440 === 0
        ? `-P${reminderMinutes / 1440}D`
        : `-PT${reminderMinutes}M`;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;TZID=Asia/Riyadh:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Riyadh:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (location) {
      lines.push(`LOCATION:${escapeIcsText(location)}`);
    }
    if (descLines.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descLines.join("\n"))}`);
    }
    if (enableAlarm) {
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push(`TRIGGER:${trigger}`);
      lines.push(`DESCRIPTION:${escapeIcsText(`Upcoming exam: ${summary}`)}`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");

  return {
    ics: lines.map(foldIcsLine).join(CRLF) + CRLF,
    exportedCount,
    excludedOnlineCount,
  };
}

export function buildExamsIcs(params: BuildExamsIcsParams): string {
  return buildExamsIcsWithStats(params).ics;
}

export function downloadExamsIcs(
  params: BuildExamsIcsParams,
  filename?: string,
): { exportedCount: number; excludedOnlineCount: number } {
  const { ics, exportedCount, excludedOnlineCount } = buildExamsIcsWithStats(params);
  if (exportedCount === 0) {
    return { exportedCount: 0, excludedOnlineCount };
  }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const safeCode = (params.termCode ?? "exams").replace(/[^A-Za-z0-9_-]+/g, "-");
  const outName = filename ?? `uoh-exams-${safeCode}.ics`;

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = outName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { exportedCount, excludedOnlineCount };
}

// ─── Academic Calendar (Kaldik) All-Day iCalendar (`.ics`) Export ───────────

export interface IcsAcademicCalendarEvent {
  id: string;
  academicYear?: string | null;
  category?: string | null;
  titleEn: string;
  titleAr: string;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  location?: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive)
  resumeDate?: string | null;
  hijriLabel?: string | null;
  updatedAt?: string | Date | null;
}

export interface BuildAcademicCalendarIcsOptions {
  calendarName?: string | null;
  academicYear?: string | null;
  lang?: "en" | "ar";
  enableAlarm?: boolean;
  /** Days before event start to trigger VALARM (e.g. `[1]`, `[3]`, `[1, 3]`). Defaults to `[1]`. */
  reminderDays?: readonly number[];
}

function formatIcsDateOnly(parts: CalendarDateParts): string {
  return `${parts.year}${pad2(parts.month)}${pad2(parts.day)}`;
}

/**
 * Generates an RFC 5545 iCalendar (`.ics`) document for Academic Calendar (`Kaldik`) events:
 * - All-day `VALUE=DATE` events (`DTSTART;VALUE=DATE` & exclusive `DTEND;VALUE=DATE` = `endDate + 1 day`)
 * - Deterministic UID `uoh-dorm-kaldik-${event.id}@uoh-dorm.local`
 * - Optional `VALARM` triggers (e.g. H-1 `-P1D` and/or H-3 `-P3D`)
 */
export function buildAcademicCalendarIcs(
  events: readonly IcsAcademicCalendarEvent[],
  options: BuildAcademicCalendarIcsOptions = {},
): string {
  const lang = options.lang === "ar" ? "ar" : "en";
  const enableAlarm = options.enableAlarm ?? true;
  const reminderDays = (options.reminderDays ?? [1])
    .filter((d) => Number.isInteger(d) && d >= 1 && d <= 30)
    .filter((d, idx, arr) => arr.indexOf(d) === idx)
    .sort((a, b) => a - b);

  const dtstamp = formatUtcStamp(new Date());
  const defaultName =
    lang === "ar"
      ? options.academicYear
        ? `التقويم الأكاديمي لجامعة حائل — ${options.academicYear} هـ`
        : "التقويم الأكاديمي لجامعة حائل"
      : options.academicYear
        ? `UoH Academic Calendar — ${options.academicYear}`
        : "UoH Academic Calendar";
  const calName = options.calendarName?.trim() || defaultName;

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UoH Dormitory//Academic Calendar v2//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    "X-WR-TIMEZONE:Asia/Riyadh",
  ];

  events.forEach((ev, idx) => {
    const startParts = parseDateParts(ev.startDate);
    const endParts = parseDateParts(ev.endDate) ?? startParts;
    if (!startParts || !endParts) return;

    const effectiveEnd = compareDateParts(endParts, startParts) >= 0 ? endParts : startParts;
    // RFC 5545 Section 3.6.1: DTEND for VALUE=DATE is non-inclusive, so add +1 day
    const exclusiveEnd = addDays(effectiveEnd, 1);

    const summary = lang === "ar" ? ev.titleAr || ev.titleEn : ev.titleEn || ev.titleAr;
    const altTitle = lang === "ar" ? ev.titleEn : ev.titleAr;
    const descParts: string[] = [];
    if (altTitle && altTitle !== summary) {
      descParts.push(altTitle);
    }
    const primaryDesc = lang === "ar" ? ev.descriptionAr || ev.descriptionEn : ev.descriptionEn || ev.descriptionAr;
    if (primaryDesc) descParts.push(primaryDesc);
    if (ev.hijriLabel) {
      descParts.push(lang === "ar" ? `التاريخ الهجري: ${ev.hijriLabel}` : `Hijri: ${ev.hijriLabel}`);
    }
    if (ev.resumeDate) {
      descParts.push(
        lang === "ar" ? `استئناف الدراسة: ${ev.resumeDate}` : `Classes resume: ${ev.resumeDate}`,
      );
    }

    const cleanId = ev.id ? ev.id.replace(/[^A-Za-z0-9_-]+/g, "") : "";
    const uid = cleanId
      ? `uoh-dorm-kaldik-${cleanId}@uoh-dorm.local`
      : `uoh-dorm-kaldik-${ev.startDate}-${idx + 1}@uoh-dorm.local`;
    const sequence = resolveSequence(ev.updatedAt);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`SEQUENCE:${sequence}`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(startParts)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(exclusiveEnd)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (ev.category) {
      lines.push(`CATEGORIES:${escapeIcsText(ev.category)}`);
    }
    if (ev.location && ev.location.trim()) {
      lines.push(`LOCATION:${escapeIcsText(ev.location.trim())}`);
    }
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    }
    if (enableAlarm) {
      for (const days of reminderDays) {
        lines.push("BEGIN:VALARM");
        lines.push("ACTION:DISPLAY");
        lines.push(`TRIGGER:-P${days}D`);
        lines.push(`DESCRIPTION:${escapeIcsText(summary)}`);
        lines.push("END:VALARM");
      }
    }
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");

  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}

export function downloadAcademicCalendarIcs(
  events: readonly IcsAcademicCalendarEvent[],
  options: BuildAcademicCalendarIcsOptions = {},
  filename?: string,
): number {
  if (events.length === 0) return 0;
  const ics = buildAcademicCalendarIcs(events, options);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const safeYear = (options.academicYear ?? "calendar").replace(/[^A-Za-z0-9_-]+/g, "-");
  const outName = filename ?? `uoh-academic-calendar-${safeYear}.ics`;

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = outName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return events.length;
}
