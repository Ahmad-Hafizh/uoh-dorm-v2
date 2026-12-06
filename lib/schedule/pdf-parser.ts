import { getDocumentProxy } from "unpdf";
import {
  computeUniqueTotalCredits,
  detectScheduleOverlaps,
  parseTime24hToMinute,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  normalizeCourseCode,
  type ScheduleSessionTypeValue,
} from "@/lib/schedule/validation";

export const MAX_PDF_PAGES = 5;

export type SchedulePdfSource = "PDF_SSB_DETAIL" | "PDF_CLASSIC_GRID";

export type SchedulePdfWarningCode =
  | "UNSUPPORTED_OR_SCANNED_PDF"
  | "PAGE_LIMIT_TRUNCATED"
  | "UNIVERSITY_ID_MISMATCH"
  | "CREDITS_MISMATCH"
  | "ROW_MISSING_DAY"
  | "ROW_MISSING_TIME"
  | "SCHEDULE_OVERLAP";

export interface SchedulePdfWarning {
  code: SchedulePdfWarningCode;
  detail?: string;
}

export interface ParsedScheduleEntry {
  tempId: string;
  crn: string | null;
  courseCode: string | null;
  section: string | null;
  courseName: string;
  creditHours: number | null;
  sessionType: ScheduleSessionTypeValue;
  dayOfWeek: ScheduleDayOfWeek | null;
  startMinute: number | null;
  endMinute: number | null;
  campus: string | null;
  building: string | null;
  room: string | null;
  instructor: string | null;
  needsReview: boolean;
  reviewReasons: string[];
}

export interface ParseSchedulePdfResult {
  source: SchedulePdfSource | null;
  metadata: {
    detectedTermLabel: string | null;
    studentUniversityId: string | null;
    reportedTotalCredits: number | null;
    computedTotalCredits: number;
    pageCount: number;
  };
  entries: ParsedScheduleEntry[];
  warnings: SchedulePdfWarning[];
}

export interface PdfTextItem {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  str: string;
}

// ─── Normalization & RTL Time Helpers ────────────────────────────────────────

const ARABIC_INDIC_MAP: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

const BIDI_INVISIBLE_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

/** Converts Arabic-Indic / Extended Arabic-Indic digits to ASCII and strips bidi control chars. */
export function normalizeArabicDigits(input: string): string {
  return input
    .replace(BIDI_INVISIBLE_RE, "")
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/** Normalizes Arabic text for resilient keyword/day matching (removes diacritics, unifies Alef/Yeh). */
export function normalizeArabicForMatch(input: string): string {
  return normalizeArabicDigits(input)
    .replace(ARABIC_DIACRITICS_RE, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

const DAY_PATTERNS: Array<{ day: ScheduleDayOfWeek; patterns: RegExp[] }> = [
  { day: "SUNDAY", patterns: [/الاحد/, /\bاحد\b/, /\bsunday\b/i, /\bsun\b/i] },
  { day: "MONDAY", patterns: [/الاثنين/, /\bاثنين\b/, /\bmonday\b/i, /\bmon\b/i] },
  { day: "TUESDAY", patterns: [/الثلاثاء/, /\bثلاثاء\b/, /\btuesday\b/i, /\btue\b/i] },
  { day: "WEDNESDAY", patterns: [/الاربعاء/, /\bاربعاء\b/, /\bwednesday\b/i, /\bwed\b/i] },
  { day: "THURSDAY", patterns: [/الخميس/, /\bخميس\b/, /\bthursday\b/i, /\bthu\b/i] },
  { day: "FRIDAY", patterns: [/الجمعه/, /\bجمعه\b/, /\bfriday\b/i, /\bfri\b/i] },
  { day: "SATURDAY", patterns: [/السبت/, /\bسبت\b/, /\bsaturday\b/i, /\bsat\b/i] },
];

/** Maps an Arabic or English weekday token/phrase to DayOfWeek. */
export function mapDayToken(raw: string): ScheduleDayOfWeek | null {
  const norm = normalizeArabicForMatch(raw);
  for (const entry of DAY_PATTERNS) {
    if (entry.patterns.some((re) => re.test(norm))) {
      return entry.day;
    }
  }
  return null;
}

/** Extracts all unique weekdays mentioned in a line (preserves Saudi week order). */
export function extractDaysFromText(raw: string): ScheduleDayOfWeek[] {
  const norm = normalizeArabicForMatch(raw);
  const found: ScheduleDayOfWeek[] = [];
  for (const entry of DAY_PATTERNS) {
    if (entry.patterns.some((re) => re.test(norm))) {
      found.push(entry.day);
    }
  }
  return found;
}

function to24hMinute(hour: number, minute: number, meridiem: "AM" | "PM"): number | null {
  if (minute < 0 || minute > 59) return null;
  if (hour === 0 && meridiem === "AM") return minute;
  if (hour < 1 || hour > 12) return null;
  if (meridiem === "AM") {
    return (hour === 12 ? 0 : hour) * 60 + minute;
  }
  return (hour === 12 ? 12 : hour + 12) * 60 + minute;
}

/**
 * Deterministic Arabic/RTL 12-hour time range disambiguator.
 * Handles jumbled/reversed RTL token orders emitted by Banner 9 SSB PDFs, e.g.:
 * - "12:50 - 11:00 صباحا مساءً" -> 11:00–12:50 (660..770)
 * - "01:50 - مساءً مساءً01:00" -> 13:00–13:50 (780..830)
 * - "10:50 - صباحا صباحا08:00" -> 08:00–10:50 (480..650)
 * - "01:50 - مساءً مساءً12:00" -> 12:00–13:50 (720..830)
 */
export function parseArabic12hRange(
  rawText: string,
): { startMinute: number; endMinute: number } | null {
  const cleaned = normalizeArabicDigits(rawText);
  const timeMatches = [...cleaned.matchAll(/(\d{1,2})\s*:\s*(\d{2})/g)];
  if (timeMatches.length < 2) return null;

  const t1 = { h: Number(timeMatches[0][1]), m: Number(timeMatches[0][2]) };
  const t2 = { h: Number(timeMatches[1][1]), m: Number(timeMatches[1][2]) };
  if (t1.m > 59 || t2.m > 59) return null;

  // If either time uses 24-hour clock explicitly (00:xx or 13..24:xx), parse directly as 24h.
  if (t1.h === 0 || t2.h === 0 || t1.h > 12 || t2.h > 12) {
    const m1 = t1.h === 24 && t1.m === 0 ? 1440 : t1.h <= 23 ? t1.h * 60 + t1.m : -1;
    const m2 = t2.h === 24 && t2.m === 0 ? 1440 : t2.h <= 23 ? t2.h * 60 + t2.m : -1;
    if (m1 < 0 || m2 < 0 || m1 === m2) return null;
    return { startMinute: Math.min(m1, m2), endMinute: Math.max(m1, m2) };
  }

  // Extract meridiem tokens even when glued to digits (e.g. "مساءً01:00", "صباحا08:00").
  const meridiems: Array<"AM" | "PM"> = [];
  const meridiemRe =
    /صباح(?:اً|ا)?|مساء(?:اً|ً|ا)?|\b(?:AM|PM)\b|(?:^|[\s\d\-–:])([صم])(?=$|[\s\d\-–:])/gi;
  let mMatch: RegExpExecArray | null;
  while ((mMatch = meridiemRe.exec(cleaned)) !== null) {
    const token = (mMatch[1] ?? mMatch[0]).trim().toUpperCase();
    if (token.startsWith("صباح") || token === "AM" || token === "ص") {
      meridiems.push("AM");
    } else if (token.startsWith("مساء") || token === "PM" || token === "م") {
      meridiems.push("PM");
    }
  }

  if (meridiems.length === 0) {
    const a = t1.h * 60 + t1.m;
    const b = t2.h * 60 + t2.m;
    if (a === b) return null;
    return { startMinute: Math.min(a, b), endMinute: Math.max(a, b) };
  }

  const pair: ["AM" | "PM", "AM" | "PM"] =
    meridiems.length >= 2 ? [meridiems[0], meridiems[1]] : [meridiems[0], meridiems[0]];

  if (pair[0] === pair[1]) {
    const a = to24hMinute(t1.h, t1.m, pair[0]);
    const b = to24hMinute(t2.h, t2.m, pair[0]);
    if (a === null || b === null || a === b) return null;
    return { startMinute: Math.min(a, b), endMinute: Math.max(a, b) };
  }

  // Mixed AM and PM: test both (t1=AM, t2=PM) and (t2=AM, t1=PM).
  const candidates: Array<{ startMinute: number; endMinute: number; duration: number }> = [];
  const a1 = to24hMinute(t1.h, t1.m, "AM");
  const p2 = to24hMinute(t2.h, t2.m, "PM");
  if (a1 !== null && p2 !== null && p2 > a1) {
    candidates.push({ startMinute: a1, endMinute: p2, duration: p2 - a1 });
  }
  const a2 = to24hMinute(t2.h, t2.m, "AM");
  const p1 = to24hMinute(t1.h, t1.m, "PM");
  if (a2 !== null && p1 !== null && p1 > a2) {
    candidates.push({ startMinute: a2, endMinute: p1, duration: p1 - a2 });
  }

  if (candidates.length === 0) return null;

  const reasonable = candidates
    .filter((c) => c.duration > 0 && c.duration <= 480)
    .sort((x, y) => x.duration - y.duration);

  const best = reasonable[0] ?? candidates.sort((x, y) => x.duration - y.duration)[0];
  return { startMinute: best.startMinute, endMinute: best.endMinute };
}

// ─── Format Detection ────────────────────────────────────────────────────────

export function detectSchedulePdfFormat(items: readonly PdfTextItem[]): SchedulePdfSource | null {
  if (items.length === 0) return null;
  const rawJoined = normalizeArabicDigits(items.map((i) => i.str).join(" "));
  const normJoined = normalizeArabicForMatch(rawJoined);
  if (!normJoined) return null;

  const isSsb =
    /reg\.uoh\.edu\.sa/i.test(rawJoined) ||
    /StudentRegistrationSsb/i.test(rawJoined) ||
    normJoined.includes("الرقم المرجعي للمقرر") ||
    normJoined.includes("مواعيد الاجتماع");

  if (isSsb) return "PDF_SSB_DETAIL";

  const isClassic =
    /ssome\.uoh\.edu\.sa/i.test(rawJoined) ||
    /ywlkssch\.P_Print_StuSchedule/i.test(rawJoined) ||
    normJoined.includes("الرقم المرجعي للشعبه") ||
    (normJoined.includes("المبني") &&
      normJoined.includes("الغرفه") &&
      normJoined.includes("النوع"));

  if (isClassic) return "PDF_CLASSIC_GRID";

  return null;
}

// ─── Line Grouping Helpers ───────────────────────────────────────────────────

interface VisualLine {
  page: number;
  y: number;
  items: PdfTextItem[];
  text: string;
}

function hasArabicChars(s: string): boolean {
  return /[\u0600-\u06FF]/.test(s);
}

/**
 * Joins items on the same visual line.
 * When a line contains Arabic text, sorts items right-to-left (x desc) so Arabic words
 * read in logical order; otherwise sorts left-to-right (x asc).
 */
function joinVisualLineItems(lineItems: readonly PdfTextItem[]): string {
  const nonEmpty = lineItems.filter((i) => i.str.trim().length > 0);
  if (nonEmpty.length === 0) return "";
  const arabicLine = nonEmpty.some((i) => hasArabicChars(i.str));
  const sorted = [...nonEmpty].sort((a, b) => (arabicLine ? b.x - a.x : a.x - b.x));
  return sorted
    .map((i) => i.str.trim())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function groupIntoVisualLines(
  items: readonly PdfTextItem[],
  yTolerance = 3.5,
): VisualLine[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    return b.y - a.y;
  });

  const lines: VisualLine[] = [];
  for (const item of sorted) {
    if (!item.str.trim()) continue;
    const last = lines[lines.length - 1];
    if (last && last.page === item.page && Math.abs(last.y - item.y) <= yTolerance) {
      last.items.push(item);
    } else {
      lines.push({ page: item.page, y: item.y, items: [item], text: "" });
    }
  }

  for (const line of lines) {
    line.text = joinVisualLineItems(line.items);
  }
  return lines;
}

function itemCenterX(item: PdfTextItem): number {
  return item.x + (item.width > 0 ? item.width / 2 : 0);
}

function parseSessionTypeFromText(
  text: string,
  creditHours: number | null,
): ScheduleSessionTypeValue {
  const norm = normalizeArabicForMatch(text);
  const upper = norm.toUpperCase();
  if (upper.includes("LABORATORY") || /\bLAB\b/.test(upper) || norm.includes("معمل") || norm.includes("مختبر") || norm.includes("عملي")) {
    return "LABORATORY";
  }
  if (upper.includes("TUTORIAL") || norm.includes("تمارين") || norm.includes("تدريب")) {
    return "TUTORIAL";
  }
  if (upper.includes("LECTURE") || norm.includes("محاضره") || norm.includes("نظري")) {
    return "LECTURE";
  }
  if (creditHours === 0) {
    return "LABORATORY";
  }
  return "LECTURE";
}

function extractNumber(raw: string): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(normalizeArabicDigits(raw));
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

/** Extracts a plausible credit-hours number (0..40) positioned adjacent to a credit label. */
function extractReportedCreditsFromLine(raw: string): number | null {
  const norm = normalizeArabicForMatch(raw);
  const labelRe = /(?:ساعات التسجيل|الساعات المسجله|اجمالي الساعات|مجموع الساعات|ساعات مسجله|وحدات)/;
  const match = labelRe.exec(norm);
  if (!match) return null;

  const start = Math.max(0, match.index - 20);
  const end = Math.min(norm.length, match.index + match[0].length + 24);
  const windowStr = norm.slice(start, end);
  const nums = [...windowStr.matchAll(/\b(\d{1,2}(?:\.\d+)?)\b/g)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 40);
  return nums[0] ?? null;
}

function makeTempId(idx: number): string {
  return `pdf-row-${idx + 1}`;
}

// ─── Model A: Banner 9 SSB Detail Parser ─────────────────────────────────────

type SsbColumnKey = "name" | "details" | "credits" | "crn" | "meetings";

interface ColumnRange {
  key: SsbColumnKey;
  centerX: number;
  minX: number;
  maxX: number;
}

function detectSsbColumns(lines: readonly VisualLine[]): {
  columns: ColumnRange[];
  headerPage: number;
  headerY: number;
} | null {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const norm = normalizeArabicForMatch(line.text);
    const hasHeaderCue =
      norm.includes("الرقم المرجعي") ||
      norm.includes("مواعيد الاجتماع") ||
      norm.includes("تفاصيل المقرر");
    if (!hasHeaderCue) continue;

    // Collect items within ±14pt vertically in case header wraps to 2 lines
    const headerItems = lines
      .filter((l) => l.page === line.page && Math.abs(l.y - line.y) <= 14)
      .flatMap((l) => l.items);

    const anchors = new Map<SsbColumnKey, number[]>();
    const pushAnchor = (key: SsbColumnKey, item: PdfTextItem) => {
      const arr = anchors.get(key) ?? [];
      arr.push(itemCenterX(item));
      anchors.set(key, arr);
    };

    for (const item of headerItems) {
      const t = normalizeArabicForMatch(item.str);
      if (!t) continue;
      if (t.includes("الاسم") || t === "اسم") pushAnchor("name", item);
      else if (t.includes("تفاصيل") || t === "المقرر") pushAnchor("details", item);
      else if (t.includes("ساعات") || t.includes("معتمد")) pushAnchor("credits", item);
      else if (t.includes("الرقم") || t.includes("المرجعي") || t.includes("للمقرر"))
        pushAnchor("crn", item);
      else if (t.includes("مواعيد") || t.includes("الاجتماع")) pushAnchor("meetings", item);
    }

    if (anchors.size >= 3) {
      const sortedCols = [...anchors.entries()]
        .map(([key, xs]) => ({
          key,
          centerX: xs.reduce((a, b) => a + b, 0) / xs.length,
        }))
        .sort((a, b) => a.centerX - b.centerX);

      const columns: ColumnRange[] = sortedCols.map((col, idx) => {
        const prev = sortedCols[idx - 1];
        const next = sortedCols[idx + 1];
        return {
          key: col.key,
          centerX: col.centerX,
          minX: prev ? (prev.centerX + col.centerX) / 2 : -Infinity,
          maxX: next ? (col.centerX + next.centerX) / 2 : Infinity,
        };
      });

      return { columns, headerPage: line.page, headerY: line.y };
    }
  }
  return null;
}

function assignSsbColumn(item: PdfTextItem, columns: readonly ColumnRange[]): SsbColumnKey {
  const cx = itemCenterX(item);
  for (const col of columns) {
    if (cx >= col.minX && cx < col.maxX) {
      return col.key;
    }
  }
  // Nearest column fallback
  let best = columns[0];
  let bestDist = Math.abs(cx - best.centerX);
  for (let i = 1; i < columns.length; i++) {
    const d = Math.abs(cx - columns[i].centerX);
    if (d < bestDist) {
      bestDist = d;
      best = columns[i];
    }
  }
  return best.key;
}

interface ParsedMeetingBlock {
  days: ScheduleDayOfWeek[];
  startMinute: number | null;
  endMinute: number | null;
  campus: string | null;
  building: string | null;
  room: string | null;
  instructor: string | null;
  rawText: string;
}

const DATE_RANGE_RE = /\d{2,4}[/-]\d{1,2}[/-]\d{2,4}/;
const TIME_PAIR_RE = /\d{1,2}\s*:\s*\d{2}.*\d{1,2}\s*:\s*\d{2}/;

function isLikelyLocationLine(line: string): boolean {
  const parts = line
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return false;
  // Instructor lines in UoH Banner 9 often contain "/" separating English and Arabic names.
  if (line.includes("/")) return false;
  if (parts.length >= 3) return true;
  const last = parts[parts.length - 1];
  return /\d/.test(last) || /male|female|building|campus|hall|lab|مبنى|مبني|قاعة|قاعه/i.test(line);
}

function parseSsbMeetingBlocks(meetingItems: readonly PdfTextItem[]): ParsedMeetingBlock[] {
  const lines = groupIntoVisualLines(meetingItems, 3.5)
    .map((l) => l.text)
    .filter((t) => t.length > 0);

  if (lines.length === 0) return [];

  const blocks: Array<{ lines: string[] }> = [];
  let current: string[] = [];
  let currentHasTime = false;
  let currentHasDay = false;

  const flush = () => {
    if (current.length > 0) {
      blocks.push({ lines: current });
      current = [];
      currentHasTime = false;
      currentHasDay = false;
    }
  };

  for (const line of lines) {
    const clean = normalizeArabicDigits(line);
    const hasDate = DATE_RANGE_RE.test(clean);
    const hasTime = TIME_PAIR_RE.test(clean);
    const lineDays = extractDaysFromText(clean);

    // Start a new meeting block when encountering a new date range, new time range,
    // or new day after the current block already captured a time range.
    if (
      current.length > 0 &&
      ((hasDate && (currentHasTime || currentHasDay)) ||
        (hasTime && currentHasTime) ||
        (lineDays.length > 0 && currentHasTime))
    ) {
      flush();
    }

    current.push(line);
    if (hasTime) currentHasTime = true;
    if (lineDays.length > 0) currentHasDay = true;
  }
  flush();

  return blocks.map((b) => {
    const daysSet = new Set<ScheduleDayOfWeek>();
    let timeRange: { startMinute: number; endMinute: number } | null = null;
    let campus: string | null = null;
    let building: string | null = null;
    let room: string | null = null;
    const instructorLines: string[] = [];

    for (const rawLine of b.lines) {
      const clean = normalizeArabicDigits(rawLine).trim();
      if (!clean) continue;

      const foundDays = extractDaysFromText(clean);
      for (const d of foundDays) daysSet.add(d);

      const parsedTime: { startMinute: number; endMinute: number } | null = !timeRange
        ? parseArabic12hRange(clean)
        : null;
      if (parsedTime) {
        timeRange = parsedTime;
        continue;
      }

      if (DATE_RANGE_RE.test(clean)) {
        continue;
      }

      if (foundDays.length > 0) {
        // Line only contained weekday name(s) (or day + non-location text)
        const stripped = normalizeArabicForMatch(clean)
          .replace(/الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت|sunday|monday|tuesday|wednesday|thursday|friday|saturday/gi, "")
          .replace(/[-–:|,،]/g, "")
          .trim();
        if (!stripped) continue;
      }

      if (!campus && !building && !room && isLikelyLocationLine(clean)) {
        const segs = clean
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (segs.length >= 3) {
          campus = segs[0].slice(0, 80);
          building = segs[1].slice(0, 80);
          room = segs.slice(2).join(", ").slice(0, 40);
        } else if (segs.length === 2) {
          building = segs[0].slice(0, 80);
          room = segs[1].slice(0, 40);
        }
        continue;
      }

      // Skip boilerplate labels like "None" / "غير محدد" / "مبنى:"
      if (/^(none|tba|n\/a|غير محدد)$/i.test(clean)) continue;
      instructorLines.push(rawLine.trim());
    }

    const instructor = instructorLines.length > 0 ? instructorLines.join(" ").slice(0, 200) : null;

    return {
      days: [...daysSet],
      startMinute: timeRange?.startMinute ?? null,
      endMinute: timeRange?.endMinute ?? null,
      campus,
      building,
      room,
      instructor,
      rawText: b.lines.join(" "),
    };
  });
}

function parseSsbCourseDetails(rawDetails: string): {
  courseCode: string | null;
  section: string | null;
} {
  const clean = normalizeArabicDigits(rawDetails);
  const codeMatch = /([A-Za-z]{2,6})\s*[-_]?\s*(\d{2,4}[A-Za-z]?)/.exec(clean);
  const courseCode = codeMatch ? normalizeCourseCode(`${codeMatch[1]} ${codeMatch[2]}`) : null;

  const withoutCode = codeMatch
    ? clean.slice(0, codeMatch.index) + " " + clean.slice(codeMatch.index + codeMatch[0].length)
    : clean;

  // Prefer explicit 2-4 digit section token (e.g. "006", "001", "050")
  const secMatch =
    /(?:الشعبة|الشعبه|section|sec\.?)[:\s-]*(\d{1,4})/i.exec(withoutCode) ??
    /\b(\d{2,4})\b/.exec(withoutCode);
  const section = secMatch ? secMatch[1] : null;

  return { courseCode, section };
}

function parseSsbDetailPdf(
  items: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[],
): ParseSchedulePdfResult {
  const allLines = groupIntoVisualLines(items, 3.5);

  // Extract detected term label & reported total credits before truncating
  let detectedTermLabel: string | null = null;
  let reportedTotalCredits: number | null = null;

  for (const line of allLines) {
    const norm = normalizeArabicForMatch(line.text);
    if (!detectedTermLabel) {
      const enTerm =
        /\b((?:First|Second|Summer)\s+Semester\s+\d{4}(?:\s*\/\s*\d{4})?)\b/i.exec(line.text) ??
        /\b(Fall|Spring|Summer)\s+\d{4}\b/i.exec(line.text);
      if (enTerm) {
        detectedTermLabel = enTerm[1].trim();
      } else if (norm.includes("الفصل الدراسي") && line.text.length <= 80) {
        detectedTermLabel = line.text.trim();
      }
    }
    if (
      reportedTotalCredits === null &&
      (norm.includes("اجمالي الساعات") || norm.includes("مجموع الساعات") || norm.includes("ساعات مسجله"))
    ) {
      const n = extractReportedCreditsFromLine(line.text);
      if (n !== null) reportedTotalCredits = n;
    }
  }

  // Stop marker: truncate everything at or after "هذا عرض عام لجدولك" or "إجمالي الساعات" / "وحدات" summary
  let stopPage = Infinity;
  let stopY = -Infinity;

  for (const line of allLines) {
    const norm = normalizeArabicForMatch(line.text);
    if (
      norm.includes("هذا عرض عام لجدولك") ||
      norm.includes("اجمالي الساعات") ||
      norm.includes("مجموع الساعات") ||
      (norm.includes("وحدات") && norm.includes("مسجل"))
    ) {
      if (reportedTotalCredits === null) {
        const n = extractNumber(line.text);
        if (n !== null) reportedTotalCredits = n;
      }
      stopPage = line.page;
      stopY = line.y;
      break;
    }
  }

  const boundedItems = items.filter((item) => {
    if (item.page < stopPage) return true;
    if (item.page > stopPage) return false;
    return item.y > stopY + 2;
  });

  const boundedLines = groupIntoVisualLines(boundedItems, 3.5);
  const detected = detectSsbColumns(boundedLines);

  if (!detected) {
    return {
      source: "PDF_SSB_DETAIL",
      metadata: {
        detectedTermLabel,
        studentUniversityId: null,
        reportedTotalCredits,
        computedTotalCredits: 0,
        pageCount,
      },
      entries: [],
      warnings: [...initialWarnings, { code: "UNSUPPORTED_OR_SCANNED_PDF", detail: "Could not locate Banner 9 SSB table columns" }],
    };
  }

  const { columns, headerPage, headerY } = detected;

  // Keep only items below the table header (and skip repeated page headers/footers)
  const tableItems = boundedItems.filter((item) => {
    if (item.page < headerPage) return false;
    if (item.page === headerPage && item.y >= headerY - 8) return false;
    const raw = item.str.trim();
    if (!raw) return false;
    if (/reg\.uoh\.edu\.sa|StudentRegistrationSsb/i.test(raw)) return false;
    if (/^\d+\s*\/\s*\d+$/.test(normalizeArabicDigits(raw))) return false;
    return true;
  });

  // Identify CRN anchors inside the `crn` column
  interface CrnAnchor {
    crn: string;
    page: number;
    y: number;
  }

  const crnAnchors: CrnAnchor[] = [];
  for (const item of tableItems) {
    if (assignSsbColumn(item, columns) !== "crn") continue;
    const clean = normalizeArabicDigits(item.str).trim();
    if (/^\d{4,6}$/.test(clean)) {
      // Avoid duplicate anchor on nearly identical Y
      const dup = crnAnchors.some((a) => a.page === item.page && Math.abs(a.y - item.y) <= 5);
      if (!dup) {
        crnAnchors.push({ crn: clean, page: item.page, y: item.y });
      }
    }
  }

  crnAnchors.sort((a, b) => (a.page !== b.page ? a.page - b.page : b.y - a.y));

  // Bucket table items into their corresponding CRN course row
  interface CourseBucket {
    anchor: CrnAnchor;
    byCol: Record<SsbColumnKey, PdfTextItem[]>;
  }

  const buckets: CourseBucket[] = crnAnchors.map((anchor) => ({
    anchor,
    byCol: { name: [], details: [], credits: [], crn: [], meetings: [] },
  }));

  if (buckets.length > 0) {
    // Group anchors by page for vertical boundary lookup
    const anchorsByPage = new Map<number, number[]>();
    buckets.forEach((b, idx) => {
      const list = anchorsByPage.get(b.anchor.page) ?? [];
      list.push(idx);
      anchorsByPage.set(b.anchor.page, list);
    });

    for (const item of tableItems) {
      // Skip repeated table header rows on page 2+
      const normStr = normalizeArabicForMatch(item.str);
      if (
        normStr === "الاسم" ||
        normStr.includes("تفاصيل المقرر") ||
        normStr.includes("ساعات معتمده") ||
        normStr.includes("الرقم المرجعي للمقرر") ||
        normStr.includes("مواعيد الاجتماع")
      ) {
        continue;
      }

      const pageBucketIndices = anchorsByPage.get(item.page) ?? [];
      let chosenIdx = -1;

      if (pageBucketIndices.length > 0) {
        // An item belongs to the anchor whose row band contains item.y.
        // Rows flow downward (y decreases). Allow a 14pt upward cushion above an anchor's Y
        // to accommodate multi-line cells vertically centered or aligned slightly above CRN.
        const firstAnchor = buckets[pageBucketIndices[0]].anchor;
        if (item.y > firstAnchor.y + 14) {
          // Continuation from last course on previous page
          const prevIdx = pageBucketIndices[0] - 1;
          chosenIdx = prevIdx >= 0 ? prevIdx : pageBucketIndices[0];
        } else {
          chosenIdx = pageBucketIndices[0];
          for (let k = 0; k < pageBucketIndices.length; k++) {
            const idx = pageBucketIndices[k];
            const anchorY = buckets[idx].anchor.y;
            if (item.y <= anchorY + 14) {
              chosenIdx = idx;
            }
          }
        }
      } else {
        // Page has no new CRN anchors -> continuation of the last anchor before this page
        for (let idx = buckets.length - 1; idx >= 0; idx--) {
          if (buckets[idx].anchor.page < item.page) {
            chosenIdx = idx;
            break;
          }
        }
      }

      if (chosenIdx >= 0) {
        const col = assignSsbColumn(item, columns);
        buckets[chosenIdx].byCol[col].push(item);
      }
    }
  }

  const entries: ParsedScheduleEntry[] = [];
  let rowCounter = 0;

  for (const bucket of buckets) {
    const nameLines = groupIntoVisualLines(bucket.byCol.name, 3.5);
    const courseName = nameLines.map((l) => l.text).join(" ").trim() || `CRN ${bucket.anchor.crn}`;

    const detailsText = groupIntoVisualLines(bucket.byCol.details, 3.5)
      .map((l) => l.text)
      .join(" ");
    const { courseCode, section } = parseSsbCourseDetails(detailsText);

    const creditsText = groupIntoVisualLines(bucket.byCol.credits, 3.5)
      .map((l) => l.text)
      .join(" ");
    const creditHours = extractNumber(creditsText);

    const blocks = parseSsbMeetingBlocks(bucket.byCol.meetings);

    if (blocks.length === 0) {
      const reviewReasons = ["ROW_MISSING_DAY", "ROW_MISSING_TIME"];
      entries.push({
        tempId: makeTempId(rowCounter++),
        crn: bucket.anchor.crn,
        courseCode,
        section,
        courseName: courseName.slice(0, 200),
        creditHours,
        sessionType: parseSessionTypeFromText(detailsText, creditHours),
        dayOfWeek: null,
        startMinute: null,
        endMinute: null,
        campus: null,
        building: null,
        room: null,
        instructor: null,
        needsReview: true,
        reviewReasons,
      });
      continue;
    }

    for (const block of blocks) {
      const days: Array<ScheduleDayOfWeek | null> = block.days.length > 0 ? block.days : [null];
      const sessionType = parseSessionTypeFromText(`${detailsText} ${block.rawText}`, creditHours);

      for (const dayOfWeek of days) {
        const reviewReasons: string[] = [];
        if (!dayOfWeek) reviewReasons.push("ROW_MISSING_DAY");
        if (
          block.startMinute === null ||
          block.endMinute === null ||
          block.endMinute <= block.startMinute
        ) {
          reviewReasons.push("ROW_MISSING_TIME");
        }

        entries.push({
          tempId: makeTempId(rowCounter++),
          crn: bucket.anchor.crn,
          courseCode,
          section,
          courseName: courseName.slice(0, 200),
          creditHours,
          sessionType,
          dayOfWeek,
          startMinute: block.startMinute,
          endMinute: block.endMinute,
          campus: block.campus,
          building: block.building,
          room: block.room,
          instructor: block.instructor,
          needsReview: reviewReasons.length > 0,
          reviewReasons,
        });
      }
    }
  }

  return finalizeParseResult({
    source: "PDF_SSB_DETAIL",
    detectedTermLabel,
    studentUniversityId: null,
    reportedTotalCredits,
    pageCount,
    entries,
    initialWarnings,
  });
}

// ─── Model B: Banner Classic Grid Parser (`ywlkssch`) ────────────────────────

interface ClassicDayColumn {
  day: ScheduleDayOfWeek;
  centerX: number;
}

const CLASSIC_DAY_LABELS: Array<{ day: ScheduleDayOfWeek; keyword: string }> = [
  { day: "SATURDAY", keyword: "السبت" },
  { day: "SUNDAY", keyword: "الاحد" },
  { day: "MONDAY", keyword: "الاثنين" },
  { day: "TUESDAY", keyword: "الثلاثاء" },
  { day: "WEDNESDAY", keyword: "الاربعاء" },
  { day: "THURSDAY", keyword: "الخميس" },
  { day: "FRIDAY", keyword: "الجمعه" },
];

function detectClassicDayColumns(lines: readonly VisualLine[]): {
  dayColumns: ClassicDayColumn[];
  headerPage: number;
  headerY: number;
  zoneMinX: number;
  zoneMaxX: number;
  otherColumns: Map<string, number>;
} | null {
  for (const line of lines) {
    const norm = normalizeArabicForMatch(line.text);
    const matchedDayCount = CLASSIC_DAY_LABELS.filter((d) => norm.includes(d.keyword)).length;
    if (matchedDayCount < 4) continue;

    // Collect items around the header band (±12pt)
    const headerItems = lines
      .filter((l) => l.page === line.page && Math.abs(l.y - line.y) <= 12)
      .flatMap((l) => l.items);

    const dayColumns: ClassicDayColumn[] = [];
    const otherColumns = new Map<string, number>();

    for (const item of headerItems) {
      const normStr = normalizeArabicForMatch(item.str);
      if (!normStr) continue;

      const matchedDays = CLASSIC_DAY_LABELS.filter((d) => normStr.includes(d.keyword));
      if (matchedDays.length === 1) {
        dayColumns.push({ day: matchedDays[0].day, centerX: itemCenterX(item) });
        continue;
      }
      if (matchedDays.length > 1) {
        // Split merged header text proportionally across [x, x + width]
        const positions = matchedDays
          .map((d) => ({ day: d.day, pos: normStr.indexOf(d.keyword) }))
          .sort((a, b) => a.pos - b.pos);
        const totalWidth = item.width > 0 ? item.width : positions.length * 24;
        const step = totalWidth / positions.length;
        // In RTL strings, the first substring sits at the right edge (x + totalWidth)
        positions.forEach((p, idx) => {
          const centerX = item.x + totalWidth - step * (idx + 0.5);
          dayColumns.push({ day: p.day, centerX });
        });
        continue;
      }

      const cx = itemCenterX(item);
      if (normStr.includes("المرجعي") || normStr.includes("الشعبه")) {
        if (normStr.includes("المرجعي")) otherColumns.set("crn", cx);
        else if (!otherColumns.has("section")) otherColumns.set("section", cx);
      } else if (normStr.includes("المبني")) {
        otherColumns.set("building", cx);
      } else if (normStr.includes("الغرفه")) {
        otherColumns.set("room", cx);
      } else if (normStr.includes("النوع")) {
        otherColumns.set("type", cx);
      } else if (normStr.includes("الساعات")) {
        otherColumns.set("credits", cx);
      } else if (normStr.includes("الرمز") || normStr.includes("رمز")) {
        otherColumns.set("code", cx);
      } else if (normStr.includes("اسم") || normStr.includes("المقرر")) {
        otherColumns.set("name", cx);
      }
    }

    // Deduplicate days keeping first match
    const uniqueDays = new Map<ScheduleDayOfWeek, ClassicDayColumn>();
    for (const col of dayColumns) {
      if (!uniqueDays.has(col.day)) uniqueDays.set(col.day, col);
    }

    const sortedDays = [...uniqueDays.values()].sort((a, b) => a.centerX - b.centerX);
    if (sortedDays.length < 4) continue;

    // Estimate average column spacing for zone boundaries
    const gaps: number[] = [];
    for (let i = 1; i < sortedDays.length; i++) {
      gaps.push(sortedDays[i].centerX - sortedDays[i - 1].centerX);
    }
    const avgGap = gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 22;
    const halfGap = Math.max(8, avgGap / 2);

    return {
      dayColumns: sortedDays,
      headerPage: line.page,
      headerY: line.y,
      zoneMinX: sortedDays[0].centerX - halfGap,
      zoneMaxX: sortedDays[sortedDays.length - 1].centerX + halfGap,
      otherColumns,
    };
  }

  return null;
}

function nearestDayColumn(cx: number, dayColumns: readonly ClassicDayColumn[]): ScheduleDayOfWeek {
  let best = dayColumns[0];
  let bestDist = Math.abs(cx - best.centerX);
  for (let i = 1; i < dayColumns.length; i++) {
    const dist = Math.abs(cx - dayColumns[i].centerX);
    if (dist < bestDist) {
      bestDist = dist;
      best = dayColumns[i];
    }
  }
  return best.day;
}

const CHECKMARK_TOKEN_RE = /^[✓✔√✗✘Xx*•●▪■1+|/\\-]$/;

function parseClassicGridPdf(
  items: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[],
): ParseSchedulePdfResult {
  const allLines = groupIntoVisualLines(items, 4);

  let studentUniversityId: string | null = null;
  let reportedTotalCredits: number | null = null;
  let detectedTermLabel: string | null = null;

  for (const line of allLines) {
    const norm = normalizeArabicForMatch(line.text);
    const clean = normalizeArabicDigits(line.text);

    if (!studentUniversityId && norm.includes("الرقم الجامعي")) {
      const m = /\b(\d{6,12})\b/.exec(clean);
      if (m) studentUniversityId = m[1];
    }
    if (
      reportedTotalCredits === null &&
      (norm.includes("ساعات التسجيل") || norm.includes("الساعات المسجله") || norm.includes("اجمالي الساعات"))
    ) {
      const n = extractReportedCreditsFromLine(line.text);
      if (n !== null) reportedTotalCredits = n;
    }
    if (!detectedTermLabel && norm.includes("الفصل الدراسي")) {
      detectedTermLabel = line.text.trim().slice(0, 100);
    }
  }

  const headerInfo = detectClassicDayColumns(allLines);
  if (!headerInfo) {
    return {
      source: "PDF_CLASSIC_GRID",
      metadata: {
        detectedTermLabel,
        studentUniversityId,
        reportedTotalCredits,
        computedTotalCredits: 0,
        pageCount,
      },
      entries: [],
      warnings: [
        ...initialWarnings,
        { code: "UNSUPPORTED_OR_SCANNED_PDF", detail: "Could not locate Classic schedule weekday columns" },
      ],
    };
  }

  const { dayColumns, headerPage, headerY, zoneMinX, zoneMaxX, otherColumns } = headerInfo;

  // Data lines below the header
  const dataLines = allLines.filter((line) => {
    if (line.page < headerPage) return false;
    if (line.page === headerPage && line.y >= headerY - 8) return false;
    const norm = normalizeArabicForMatch(line.text);
    if (!norm) return false;
    if (/ssome\.uoh\.edu\.sa|ywlkssch/i.test(line.text)) return false;
    if (norm.includes("ساعات التسجيل") || norm.includes("الرقم الجامعي")) return false;
    if (norm.includes("السبت") && norm.includes("الاحد") && norm.includes("الاثنين")) return false;
    return true;
  });

  const entries: ParsedScheduleEntry[] = [];
  let rowCounter = 0;

  for (const line of dataLines) {
    const cleanLine = normalizeArabicDigits(line.text);
    const codeMatch = /([A-Za-z]{2,6})\s*[-_]\s*(\d{2,4}[A-Za-z]?)/.exec(cleanLine) ??
      /\b([A-Za-z]{2,6})\s+(\d{3,4}[A-Za-z]?)\b/.exec(cleanLine);
    const timeMatches = [...cleanLine.matchAll(/\b(\d{1,2}:\d{2})\b/g)];
    const crnMatch = /\b(\d{4,6})\b/.exec(cleanLine);

    // Must look like a schedule row (has course code, CRN, or time pair)
    if (!codeMatch && !crnMatch && timeMatches.length < 2) {
      // Continuation line of previous course name?
      if (entries.length > 0 && hasArabicChars(line.text) && line.text.length <= 80) {
        const last = entries[entries.length - 1];
        if (!last.courseName.includes(line.text.trim())) {
          last.courseName = `${last.courseName} ${line.text.trim()}`.slice(0, 200);
        }
      }
      continue;
    }

    const courseCode = codeMatch ? normalizeCourseCode(`${codeMatch[1]} ${codeMatch[2]}`) : null;

    // Parse 24h start/end minutes directly
    let startMinute: number | null = null;
    let endMinute: number | null = null;
    if (timeMatches.length >= 2) {
      try {
        const m1 = parseTime24hToMinute(timeMatches[0][1]);
        const m2 = parseTime24hToMinute(timeMatches[1][1]);
        if (m1 !== m2) {
          startMinute = Math.min(m1, m2);
          endMinute = Math.max(m1, m2);
        }
      } catch {
        // Keep null -> flagged with ROW_MISSING_TIME
      }
    }

    // Separate items inside the 7-day checkbox zone vs metadata items
    const matchedDaysSet = new Set<ScheduleDayOfWeek>();
    const nonDayItems: PdfTextItem[] = [];

    for (const item of line.items) {
      const trimmed = item.str.trim();
      if (!trimmed) continue;
      const cx = itemCenterX(item);
      if (cx >= zoneMinX && cx <= zoneMaxX) {
        const cleanTok = normalizeArabicDigits(trimmed);
        if (CHECKMARK_TOKEN_RE.test(cleanTok) || cleanTok.length <= 2) {
          matchedDaysSet.add(nearestDayColumn(cx, dayColumns));
          continue;
        }
      }
      nonDayItems.push(item);
    }

    // Helper to pick item closest to a detected header column X
    const findItemNearCol = (colKey: string, maxDist = 45): PdfTextItem | null => {
      const targetX = otherColumns.get(colKey);
      if (targetX === undefined) return null;
      let best: PdfTextItem | null = null;
      let bestDist = maxDist;
      for (const item of nonDayItems) {
        const d = Math.abs(itemCenterX(item) - targetX);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      return best;
    };

    const crnItem = findItemNearCol("crn", 45);
    const crnRaw = crnItem ? normalizeArabicDigits(crnItem.str).trim() : null;
    const crn = crnRaw && /^\d{4,6}$/.test(crnRaw) ? crnRaw : crnMatch?.[1] ?? null;

    const creditsItem = findItemNearCol("credits", 35);
    let creditHours: number | null = null;
    if (creditsItem) {
      const n = extractNumber(creditsItem.str);
      if (n !== null && n <= 12) creditHours = n;
    }

    const buildingItem = findItemNearCol("building", 45);
    const building =
      buildingItem?.str.trim().slice(0, 80) ??
      (/\b([A-Z]{2,6}-[A-Z0-9]{1,4})\b/.exec(cleanLine)?.[1] ?? null);

    const roomItem = findItemNearCol("room", 35);
    const room = roomItem?.str.trim().slice(0, 40) ?? null;

    const sectionItem = findItemNearCol("section", 35);
    let section: string | null = null;
    if (sectionItem) {
      const s = normalizeArabicDigits(sectionItem.str).trim();
      if (/^\d{1,4}$/.test(s)) section = s;
    }
    if (!section) {
      // Fallback: find a 2-3 digit token distinct from CRN and room
      const secCandidates = [...cleanLine.matchAll(/\b(\d{2,3})\b/g)]
        .map((m) => m[1])
        .filter((v) => v !== crn && v !== room);
      section = secCandidates[0] ?? null;
    }

    const typeItem = findItemNearCol("type", 50);
    const sessionType = parseSessionTypeFromText(
      typeItem?.str ?? cleanLine,
      creditHours,
    );

    // Course name: prefer Arabic items outside day zone (and not matching type/building)
    const arabicNameItems = nonDayItems.filter((item) => {
      const s = item.str.trim();
      if (!hasArabicChars(s)) return false;
      const n = normalizeArabicForMatch(s);
      if (n === "محاضره" || n === "معمل" || n === "مختبر" || n === "نظري" || n === "عملي") {
        return false;
      }
      return true;
    });
    const courseName =
      joinVisualLineItems(arabicNameItems) ||
      courseCode ||
      (crn ? `CRN ${crn}` : "Untitled Course");

    const days: Array<ScheduleDayOfWeek | null> =
      matchedDaysSet.size > 0 ? [...matchedDaysSet] : [null];

    for (const dayOfWeek of days) {
      const reviewReasons: string[] = [];
      if (!dayOfWeek) reviewReasons.push("ROW_MISSING_DAY");
      if (startMinute === null || endMinute === null || endMinute <= startMinute) {
        reviewReasons.push("ROW_MISSING_TIME");
      }

      entries.push({
        tempId: makeTempId(rowCounter++),
        crn,
        courseCode,
        section,
        courseName: courseName.slice(0, 200),
        creditHours,
        sessionType,
        dayOfWeek,
        startMinute,
        endMinute,
        campus: null,
        building,
        room,
        instructor: null,
        needsReview: reviewReasons.length > 0,
        reviewReasons,
      });
    }
  }

  return finalizeParseResult({
    source: "PDF_CLASSIC_GRID",
    detectedTermLabel,
    studentUniversityId,
    reportedTotalCredits,
    pageCount,
    entries,
    initialWarnings,
  });
}

// ─── Finalization & Structured Warnings ──────────────────────────────────────

function finalizeParseResult(params: {
  source: SchedulePdfSource;
  detectedTermLabel: string | null;
  studentUniversityId: string | null;
  reportedTotalCredits: number | null;
  pageCount: number;
  entries: ParsedScheduleEntry[];
  initialWarnings: SchedulePdfWarning[];
}): ParseSchedulePdfResult {
  const warnings: SchedulePdfWarning[] = [...params.initialWarnings];
  const computedTotalCredits = computeUniqueTotalCredits(params.entries) ?? 0;

  if (
    params.reportedTotalCredits !== null &&
    Math.abs(params.reportedTotalCredits - computedTotalCredits) > 0.01
  ) {
    warnings.push({
      code: "CREDITS_MISMATCH",
      detail: `Reported ${params.reportedTotalCredits} credits vs parsed ${computedTotalCredits} credits`,
    });
  }

  const missingDayCount = params.entries.filter((e) => e.dayOfWeek === null).length;
  if (missingDayCount > 0) {
    warnings.push({
      code: "ROW_MISSING_DAY",
      detail: `${missingDayCount} session(s) need weekday selection`,
    });
  }

  const missingTimeCount = params.entries.filter(
    (e) => e.startMinute === null || e.endMinute === null || e.endMinute <= e.startMinute,
  ).length;
  if (missingTimeCount > 0) {
    warnings.push({
      code: "ROW_MISSING_TIME",
      detail: `${missingTimeCount} session(s) need valid start/end times`,
    });
  }

  const validEntries = params.entries.filter(
    (e): e is ParsedScheduleEntry & { dayOfWeek: ScheduleDayOfWeek; startMinute: number; endMinute: number } =>
      e.dayOfWeek !== null &&
      e.startMinute !== null &&
      e.endMinute !== null &&
      e.endMinute > e.startMinute,
  );
  const overlaps = detectScheduleOverlaps(validEntries);
  if (overlaps.length > 0) {
    warnings.push({
      code: "SCHEDULE_OVERLAP",
      detail: `${overlaps.length} overlapping session pair(s) detected`,
    });
  }

  return {
    source: params.source,
    metadata: {
      detectedTermLabel: params.detectedTermLabel,
      studentUniversityId: params.studentUniversityId,
      reportedTotalCredits: params.reportedTotalCredits,
      computedTotalCredits,
      pageCount: params.pageCount,
    },
    entries: params.entries,
    warnings,
  };
}

// ─── Main Entry Points ───────────────────────────────────────────────────────

/** Pure parser accepting pre-extracted PDF text items (used directly in unit tests). */
export function parseUohScheduleItems(
  items: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[] = [],
): ParseSchedulePdfResult {
  const source = detectSchedulePdfFormat(items);
  if (!source) {
    return {
      source: null,
      metadata: {
        detectedTermLabel: null,
        studentUniversityId: null,
        reportedTotalCredits: null,
        computedTotalCredits: 0,
        pageCount,
      },
      entries: [],
      warnings: [...initialWarnings, { code: "UNSUPPORTED_OR_SCANNED_PDF" }],
    };
  }

  if (source === "PDF_SSB_DETAIL") {
    return parseSsbDetailPdf(items, pageCount, initialWarnings);
  }
  return parseClassicGridPdf(items, pageCount, initialWarnings);
}

/**
 * Parses an uploaded University of Ha'il schedule PDF buffer (Banner 9 SSB Detail or
 * Banner Classic Grid) using coordinate-aware text extraction via `unpdf`.
 * Never throws on unsupported/scanned PDFs — returns `UNSUPPORTED_OR_SCANNED_PDF` warning instead.
 */
export async function parseUohSchedulePdf(
  input: Buffer | Uint8Array,
): Promise<ParseSchedulePdfResult> {
  const data = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input);
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    pdf = await getDocumentProxy(data);
    const pageCount = pdf.numPages;
    const pagesToRead = Math.min(pageCount, MAX_PDF_PAGES);
    const initialWarnings: SchedulePdfWarning[] = [];

    if (pageCount > MAX_PDF_PAGES) {
      initialWarnings.push({
        code: "PAGE_LIMIT_TRUNCATED",
        detail: `Only the first ${MAX_PDF_PAGES} of ${pageCount} pages were scanned`,
      });
    }

    const items: PdfTextItem[] = [];
    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      for (const rawItem of textContent.items) {
        if (
          rawItem &&
          typeof rawItem === "object" &&
          "str" in rawItem &&
          typeof rawItem.str === "string" &&
          "transform" in rawItem &&
          Array.isArray(rawItem.transform) &&
          rawItem.transform.length >= 6
        ) {
          const x = Number(rawItem.transform[4]);
          const y = Number(rawItem.transform[5]);
          const width = "width" in rawItem && typeof rawItem.width === "number" ? rawItem.width : 0;
          const height =
            "height" in rawItem && typeof rawItem.height === "number" ? rawItem.height : 0;
          if (Number.isFinite(x) && Number.isFinite(y)) {
            items.push({ page: pageNum, x, y, width, height, str: rawItem.str });
          }
        }
      }
    }

    return parseUohScheduleItems(items, pageCount, initialWarnings);
  } catch {
    return {
      source: null,
      metadata: {
        detectedTermLabel: null,
        studentUniversityId: null,
        reportedTotalCredits: null,
        computedTotalCredits: 0,
        pageCount: 0,
      },
      entries: [],
      warnings: [{ code: "UNSUPPORTED_OR_SCANNED_PDF" }],
    };
  } finally {
    if (pdf) {
      await pdf.cleanup().catch(() => {});
    }
  }
}
