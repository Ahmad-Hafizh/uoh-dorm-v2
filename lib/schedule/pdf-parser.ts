import { getDocumentProxy, getResolvedPDFJS } from "unpdf";
import {
  computeUniqueTotalCredits,
  detectScheduleOverlaps,
  isOnlineScheduleEntry,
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
  | "ROW_MISSING_LOCATION"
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
  isOnline: boolean;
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

export interface PdfGraphicMark {
  page: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

// ─── Shared Arabic Normalizer, Fragment Merger & Visual-Order Matcher ────────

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

/** Converts Arabic-Indic / Extended Arabic-Indic digits to ASCII, normalizes NBSP/NNBSP, and strips bidi control chars. */
export function normalizeArabicDigits(input: string): string {
  return input
    .normalize("NFKC")
    .replace(BIDI_INVISIBLE_RE, "")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Full PDF text normalizer shared across Model A & Model B:
 * - NFKC converts Arabic Presentation Forms (U+FB50–U+FEFF) to standard Arabic letters.
 * - Converts Arabic-Indic digits to ASCII 0-9 and normalizes NBSP/NNBSP (`\u00A0`, `\u202F`).
 * - Removes harakat/diacritics, tatweel, and bidi control marks.
 * - Unifies Alef (أإآٱ -> ا), Yeh (ى -> ي), Teh Marbuta (ة -> ه).
 * - Repairs Chrome Print-to-PDF & iOS Quartz PDFContext broken Arabic CMap ligatures
 *   in both logical order (e.g. ا+ربعاء, الثCثاء, اPثنN, اDسم, ا5قرر, ا5رجعي, ا%ستمر, ا=سبوعي)
 *   and visual-reversed order (e.g. مسDا, ررق5ا, ءاثCثلا, NنثPا, رمتس%ا, يعوبس=ا).
 * - Collapses whitespace.
 */
export function normalizePdfText(input: string): string {
  return normalizeArabicDigits(input)
    .replace(ARABIC_DIACRITICS_RE, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    // Contextual Arabic weekday CMap ligature repairs — logical order (Chrome & iOS Quartz)
    .replace(/ا[+?:,17LD=]ربعاء/g, "الاربعاء")
    .replace(/الث[+?:,3PC]ثاء/g, "الثلاثاء")
    .replace(/ا[+?:,17D=]حد/g, "الاحد")
    .replace(/ا[+?:,17LP]ثن(?:ين|[JLN5])/g, "الاثنين")
    // Contextual Arabic weekday CMap ligature repairs — visual-reversed order (iOS Quartz)
    .replace(/ءاعبر[+?:,17LD=]ا/g, "ءاعبرالا")
    .replace(/ءاث[+?:,3PC]ثلا/g, "ءاثالثلا")
    .replace(/دح[+?:,17D=]ا/g, "دحالا")
    .replace(/[JLN5]نث[+?:,17LP]ا/g, "نينثالا")
    // General Arabic CMap ligature repairs strictly bounded by adjacent Arabic letters (logical)
    .replace(/ا[+?:,D=](?=[\u0600-\u06FF])/g, "الا")
    .replace(/ا[)HR5%J](?=[\u0600-\u06FF])/g, "الم")
    .replace(/ا[17](?=[\u0600-\u06FF]{2,})/g, "الا")
    // General Arabic CMap ligature repairs strictly bounded by adjacent Arabic letters (visual-reversed)
    .replace(/(?<=[\u0600-\u06FF])[+?:,D=17]ا(?=$|[\s\W])/g, "الا")
    .replace(/(?<=[\u0600-\u06FF])[)HR5%J]ا(?=$|[\s\W])/g, "ملا")
    .replace(/\s+/g, " ")
    .trim();
}

/** Alias kept for backward compatibility. */
export const normalizeArabicForMatch = normalizePdfText;

function reverseStringChars(input: string): string {
  return [...input].reverse().join("");
}

/**
 * Resilient keyword matcher supporting Arabic/English text in normalized forms:
 * 1. Normal (`normalizePdfText`)
 * 2. Without spaces (handles split glyph spacing inside Arabic words)
 * 3. Character-reversed (handles visual LTR glyph order emitted by PDF.js)
 * 4. Word-reversed for multi-word phrases (handles swapped RTL word runs)
 */
export function matchesArabicKeyword(text: string, keywords: readonly string[]): boolean {
  const norm = normalizePdfText(text).toLowerCase();
  if (!norm) return false;
  const noSpace = norm.replace(/\s+/g, "");
  const reversed = reverseStringChars(norm);
  const reversedNoSpace = reverseStringChars(noSpace);

  for (const kw of keywords) {
    const kNorm = normalizePdfText(kw).toLowerCase();
    if (!kNorm) continue;
    const kNoSpace = kNorm.replace(/\s+/g, "");
    if (
      norm.includes(kNorm) ||
      noSpace.includes(kNoSpace) ||
      reversed.includes(kNorm) ||
      reversedNoSpace.includes(kNoSpace)
    ) {
      return true;
    }
    if (kNorm.includes(" ")) {
      const kWordReversed = kNorm.split(/\s+/).reverse().join(" ");
      if (norm.includes(kWordReversed)) {
        return true;
      }
    }
  }
  return false;
}

function hasArabicChars(s: string): boolean {
  return /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s);
}

const ARABIC_PRES_FORM_RE = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
// Arabic Presentation Forms in Initial/Medial glyph slots (cannot appear at the logical end of a word)
const ARABIC_PRES_INITIAL_MEDIAL_RE =
  /[\uFE8B\uFE8C\uFE91\uFE92\uFE97\uFE98\uFE9B\uFE9C\uFE9F\uFEA0\uFEA3\uFEA4\uFEA7\uFEA8\uFEB3\uFEB4\uFEB7\uFEB8\uFEBB\uFEBC\uFEBF\uFEC0\uFEC3\uFEC4\uFEC7\uFEC8\uFECB\uFECC\uFECF\uFED0\uFED3\uFED4\uFED7\uFED8\uFEDB\uFEDC\uFEDF\uFEE0\uFEE3\uFEE4\uFEE7\uFEE8\uFEEB\uFEEC\uFEF3\uFEF4]/;

/**
 * Normalizes an Arabic text segment extracted from Android Skia/PDF, Chrome Print-to-PDF,
 * or iOS Quartz PDFContext:
 * - Detects visual-reversed Arabic (Presentation Forms ending with initial/medial glyphs,
 *   or iOS Quartz reversed words like `يواعرقلا <ادبع دمحم`) and restores logical reading order.
 * - Repairs iOS Quartz ligatures (`اJخيمر` -> `المخيمر`, `عبدا` / `عبدا<` -> `عبد الله`).
 * - Normalizes Skia's reversed Allah ligature (`اهلل` / `للها`) to `الله`.
 */
export function normalizeArabicDisplaySegment(input: string): string {
  const trimmed = input
    .replace(BIDI_INVISIBLE_RE, "")
    .replace(/[\u00A0\u202F]/g, " ")
    .trim();
  if (!trimmed) return "";

  let working = trimmed;
  let didReverse = false;

  if (ARABIC_PRES_FORM_RE.test(working)) {
    const words = working.split(/\s+/).filter(Boolean);
    let reversedScore = 0;
    let logicalScore = 0;
    for (const w of words) {
      const chars = [...w];
      if (chars.length < 2) continue;
      if (ARABIC_PRES_INITIAL_MEDIAL_RE.test(chars[chars.length - 1])) reversedScore++;
      if (ARABIC_PRES_INITIAL_MEDIAL_RE.test(chars[0])) logicalScore++;
    }
    if (reversedScore > logicalScore) {
      working = [...working].reverse().join("");
      didReverse = true;
    }
  }

  // Detect visual-reversed standard Arabic from iOS Quartz (e.g. "يواعرقلا <ادبع دمحم")
  if (!didReverse) {
    const words = working.split(/\s+/).filter(Boolean);
    const hasReversedAllah = words.some((w) => w.includes("<ادبع"));
    const reversedAlCount = words.filter((w) => /^[\u0600-\u06FF<]{3,}لا$/.test(w)).length;
    const logicalAlCount = words.filter((w) => /^ال[\u0600-\u06FF]{2,}$/.test(w)).length;
    if (hasReversedAllah || (reversedAlCount > 0 && logicalAlCount === 0)) {
      working = [...working].reverse().join("");
    }
  }

  return working
    .normalize("NFKC")
    // Repair iOS Quartz Arabic CMap ligatures while preserving display spelling
    .replace(/ا[)HR5%J](?=[\u0600-\u06FF])/g, "الم")
    .replace(/اD(?=[\u0600-\u06FF])/g, "الا")
    .replace(/ا[+=](?=[\u0600-\u06FF])/g, "الأ")
    .replace(/(^|\s)عبدا(?:<)?(?=$|\s)/g, "$1عبد الله")
    .replace(/(^|\s)(?:اهلل|للها)(?=$|\s)/g, "$1الله")
    .replace(/\s+/g, " ")
    .trim();
}

const STANDALONE_COURSE_CODE_RE = /^[A-Z]{2,6}\s*-?\s*\d{3,4}[A-Z]?(?:\s+\d{1,4})?$/i;
const STANDALONE_DECIMAL_CREDIT_RE = /^\d+\.\d$/;
const STANDALONE_CRN_RE = /^\d{4,6}$/;
const GREGORIAN_DATE_START_RE = /^\d{2}\/\d{2}\/\d{4}/;

/**
 * Merges horizontally adjacent PDF text fragments on the same line (y tolerance ±3pt)
 * into coherent word/cell tokens when `gap <= max(4pt, charWidth * 0.6)`.
 * Guards against merging across distinct table columns (standalone course codes, CRN + date,
 * multi-day headers, or Arabic-vs-Latin script boundaries).
 * Preserves RTL order for separated Arabic words and for Android Skia visual-order Presentation Forms.
 */
export function mergeAdjacentLineFragments(
  items: readonly PdfTextItem[],
  yTolerance = 3,
): PdfTextItem[] {
  const nonEmpty = items.filter((i) => i.str.replace(BIDI_INVISIBLE_RE, "").trim().length > 0);
  if (nonEmpty.length === 0) return [];

  const sorted = [...nonEmpty].sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    if (Math.abs(a.y - b.y) > yTolerance) return b.y - a.y;
    return a.x - b.x;
  });

  // Group into horizontal lines by y tolerance
  const rawLines: PdfTextItem[][] = [];
  for (const item of sorted) {
    const lastLine = rawLines[rawLines.length - 1];
    if (
      lastLine &&
      lastLine[0].page === item.page &&
      Math.abs(lastLine[0].y - item.y) <= yTolerance
    ) {
      lastLine.push(item);
    } else {
      rawLines.push([item]);
    }
  }

  const mergedAll: PdfTextItem[] = [];

  for (const line of rawLines) {
    line.sort((a, b) => a.x - b.x);
    let current: PdfTextItem = { ...line[0] };

    for (let i = 1; i < line.length; i++) {
      const next = line[i];
      const currentRight = current.x + Math.max(0, current.width);
      const gap = next.x - currentRight;
      const charCount = Math.max(1, current.str.trim().length);
      const charWidth = current.width > 0 ? current.width / charCount : 5;
      const mergeThreshold = Math.max(4, charWidth * 0.6);

      const curTrim = normalizeArabicDigits(current.str).trim();
      const nextTrim = normalizeArabicDigits(next.str).trim();
      const curArabic = hasArabicChars(current.str);
      const nextArabic = hasArabicChars(next.str);

      const blockMerge =
        // Never merge standalone course codes / code+section (e.g. "LAW 129 007", "SHAR 101")
        // into neighboring title or credit cells (even at 1.3pt tight spacing)
        STANDALONE_COURSE_CODE_RE.test(curTrim) ||
        STANDALONE_COURSE_CODE_RE.test(nextTrim) ||
        // Never merge decimal credit hours (e.g. "2.0", "3.0") into neighboring Course Details or CRN cells
        STANDALONE_DECIMAL_CREDIT_RE.test(curTrim) ||
        STANDALONE_DECIMAL_CREDIT_RE.test(nextTrim) ||
        // Never merge a standalone 4–6 digit CRN with an adjacent Gregorian date range
        (STANDALONE_CRN_RE.test(curTrim) && GREGORIAN_DATE_START_RE.test(nextTrim)) ||
        // Never merge a multi-day Classic grid header cell with adjacent column headers
        extractDaysFromText(current.str).length >= 4 ||
        extractDaysFromText(next.str).length >= 4 ||
        // Never merge mixed Arabic/non-Arabic runs (keeps RTL Arabic words separate from adjacent
        // colons, pipes, numbers, and English tokens like `| 21 :` next to `مسجل`)
        curArabic !== nextArabic;

      if (!blockMerge && gap <= mergeThreshold) {
        const bothArabic = curArabic && nextArabic;
        const needsSpace =
          gap > Math.max(1.5, charWidth * 0.35) &&
          !current.str.endsWith(" ") &&
          !next.str.startsWith(" ");
        const hasPresForms =
          ARABIC_PRES_FORM_RE.test(current.str) || ARABIC_PRES_FORM_RE.test(next.str);

        // - Separated Arabic words on an RTL line: rightmost (`next`) precedes leftmost (`current`).
        // - Tightly-touching visual-order Arabic Presentation Forms (Android Skia/PDF): rightmost glyph precedes leftmost.
        // - Standard touching glyphs / Latin runs: preserve left-to-right order.
        const combinedStr =
          bothArabic && needsSpace
            ? `${next.str.trim()} ${current.str.trim()}`
            : bothArabic && hasPresForms
              ? `${next.str}${current.str}`
              : needsSpace
                ? `${current.str.trimEnd()} ${next.str.trimStart()}`
                : `${current.str}${next.str}`;

        const nextRight = next.x + Math.max(0, next.width);
        const minX = Math.min(current.x, next.x);
        const maxRight = Math.max(currentRight, nextRight);

        current = {
          page: current.page,
          x: minX,
          y: (current.y + next.y) / 2,
          width: Math.max(0, maxRight - minX),
          height: Math.max(current.height, next.height),
          str: combinedStr,
        };
      } else {
        mergedAll.push(current);
        current = { ...next };
      }
    }
    mergedAll.push(current);
  }

  return mergedAll;
}

// ─── Weekday & RTL 12-Hour Time Helpers ──────────────────────────────────────

const DAY_KEYWORDS: Array<{ day: ScheduleDayOfWeek; ar: string[]; en: RegExp[] }> = [
  { day: "SUNDAY", ar: ["الاحد"], en: [/\bsunday\b/i, /\bsun\b/i] },
  { day: "MONDAY", ar: ["الاثنين"], en: [/\bmonday\b/i, /\bmon\b/i] },
  { day: "TUESDAY", ar: ["الثلاثاء"], en: [/\btuesday\b/i, /\btue\b/i] },
  { day: "WEDNESDAY", ar: ["الاربعاء"], en: [/\bwednesday\b/i, /\bwed\b/i] },
  { day: "THURSDAY", ar: ["الخميس"], en: [/\bthursday\b/i, /\bthu\b/i] },
  { day: "FRIDAY", ar: ["الجمعه"], en: [/\bfriday\b/i, /\bfri\b/i] },
  { day: "SATURDAY", ar: ["السبت"], en: [/\bsaturday\b/i, /\bsat\b/i] },
];

/** Maps an Arabic (normal or visual-reversed) or English weekday token/phrase to DayOfWeek. */
export function mapDayToken(raw: string): ScheduleDayOfWeek | null {
  const norm = normalizePdfText(raw);
  for (const entry of DAY_KEYWORDS) {
    if (matchesArabicKeyword(norm, entry.ar) || entry.en.some((re) => re.test(norm))) {
      return entry.day;
    }
  }
  return null;
}

/**
 * Extracts all unique weekdays mentioned in a line (comma, Arabic comma, slash, or space separated),
 * supporting English full/abbreviated names and Arabic normal/reversed/CMap-repaired names.
 */
export function parseDaysOfWeek(raw: string): ScheduleDayOfWeek[] {
  const norm = normalizePdfText(raw);
  const found: ScheduleDayOfWeek[] = [];
  for (const entry of DAY_KEYWORDS) {
    if (matchesArabicKeyword(norm, entry.ar) || entry.en.some((re) => re.test(norm))) {
      found.push(entry.day);
    }
  }
  return found;
}

/** Alias kept for backward compatibility. */
export const extractDaysFromText = parseDaysOfWeek;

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
 * Handles jumbled/reversed RTL token orders and visual-reversed Arabic meridiem strings:
 * - "12:50 - 11:00 صباحا مساءً" -> 11:00–12:50 (660..770)
 * - "01:50 - مساءً مساءً01:00" -> 13:00–13:50 (780..830)
 * - "10:50 - صباحا صباحا08:00" -> 08:00–10:50 (480..650)
 * - "01:50 - مساءً مساءً12:00" -> 12:00–13:50 (720..830)
 * - "12:50 - 11:00 احابص ءاسم" -> 11:00–12:50 (660..770)
 */
export function parseArabic12hRange(
  rawText: string,
): { startMinute: number; endMinute: number } | null {
  const cleaned = normalizePdfText(rawText);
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

  // Extract meridiem tokens in Arabic logical/reversed forms and English AM/PM (with or without space/dash)
  const meridiems: Array<"AM" | "PM"> = [];
  const meridiemRe =
    /صباحا?|ا?حابص|مساءا?|ا?ءاسم|(?:^|[^A-Za-z])(AM|PM)(?![A-Za-z])|(?:^|[\s\d\-–:])([صم])(?=$|[\s\d\-–:])/gi;
  let mMatch: RegExpExecArray | null;
  while ((mMatch = meridiemRe.exec(cleaned)) !== null) {
    const token = (mMatch[1] ?? mMatch[2] ?? mMatch[0]).trim().toUpperCase();
    if (
      token.startsWith("صباح") ||
      token.includes("حابص") ||
      token === "AM" ||
      token === "ص"
    ) {
      meridiems.push("AM");
    } else if (
      token.startsWith("مساء") ||
      token.includes("ءاسم") ||
      token === "PM" ||
      token === "م"
    ) {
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

const ENGLISH_SSB_HEADER_RES: readonly RegExp[] = [
  /\btitle\b/i,
  /\bcourse\s+details\b/i,
  /\bcredit\s+hours\b/i,
  /\bcrn\b/i,
  /\bmeeting\s+times\b/i,
];

export function detectSchedulePdfFormat(items: readonly PdfTextItem[]): SchedulePdfSource | null {
  if (items.length === 0) return null;
  const merged = mergeAdjacentLineFragments(items, 3);
  const rawJoined = normalizeArabicDigits(merged.map((i) => i.str).join(" "));
  const normJoined = normalizePdfText(rawJoined);
  if (!normJoined) return null;

  const englishHeaderMatches = ENGLISH_SSB_HEADER_RES.filter((re) => re.test(rawJoined)).length;
  const hasUohProdBannerCue =
    /\buoh\s+prod\b/i.test(rawJoined) &&
    (/\bschedule\b/i.test(rawJoined) ||
      /\btotal\s+hours\b/i.test(rawJoined) ||
      /\b(?:first|second|summer)\s+semester\b/i.test(rawJoined) ||
      /\b(?:undergraduate|graduate)\b/i.test(rawJoined) ||
      matchesArabicKeyword(normJoined, ["جدول"]) ||
      /this\s+is\s+a\s+general\s+view\s+of\s+your\s+term\s+schedule/i.test(rawJoined));

  const isSsb =
    /reg\.uoh\.edu\.sa/i.test(rawJoined) ||
    /StudentRegistrationSsb/i.test(rawJoined) ||
    matchesArabicKeyword(normJoined, ["الرقم المرجعي للمقرر", "مواعيد الاجتماع"]) ||
    englishHeaderMatches >= 3 ||
    hasUohProdBannerCue;

  if (isSsb) return "PDF_SSB_DETAIL";

  const isClassic =
    /ssome\.uoh\.edu\.sa/i.test(rawJoined) ||
    /ywlkssch\.P_Print_StuSchedule/i.test(rawJoined) ||
    matchesArabicKeyword(normJoined, ["الرقم المرجعي للشعبة"]) ||
    (matchesArabicKeyword(normJoined, ["المبني"]) &&
      matchesArabicKeyword(normJoined, ["الغرفة"]) &&
      matchesArabicKeyword(normJoined, ["النوع"]));

  if (isClassic) return "PDF_CLASSIC_GRID";

  // Structural Banner 9 SSB fallback for URL-less iOS/mobile prints:
  // course code + decimal credit hours + non-year 4-6 digit CRN + HH:MM meeting time
  const hasBanner9RowSignature =
    /\b[A-Z]{2,6}\s+\d{3,4}\b/.test(rawJoined) &&
    /\b\d+\.\d\b/.test(rawJoined) &&
    /\b\d{1,2}\s*:\s*\d{2}\b/.test(rawJoined) &&
    [...rawJoined.matchAll(/\b(\d{4,6})\b/g)].some((m) => !isLikelyCalendarYear(m[1]));

  if (hasBanner9RowSignature) return "PDF_SSB_DETAIL";

  return null;
}

// ─── Line Grouping & Numeric Helpers ─────────────────────────────────────────

interface VisualLine {
  page: number;
  y: number;
  items: PdfTextItem[];
  text: string;
}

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

function itemRightEdge(item: PdfTextItem): number {
  return item.x + Math.max(0, item.width);
}

const PRINT_URL_RE = /^(?:https?:\/\/|www\.)|(?:reg|ssome)\.uoh\.edu\.sa|StudentRegistrationSsb|ywlkssch/i;
const PRINT_PAGE_NUM_RE = /^Page\s+\d+\s+of\s+\d+$/i;
const PRINT_TIMESTAMP_RE =
  /^\d{1,2}\/\d{1,2}\/\d{4}\s*,\s*\d{1,2}\s*:\s*\d{2}(?:\s*(?:AM|PM))?$/i;

/**
 * Removes browser Print-to-PDF margin footers/headers (URLs, `Page X of Y`, and print
 * timestamps like `30/08/2026, 8:32 AM` including split fragments on the same footer y line).
 * Does NOT strip the bottom area indiscriminately so student metadata blocks remain intact.
 */
function stripBrowserPrintFooterItems(items: readonly PdfTextItem[]): PdfTextItem[] {
  const footerBands: Array<{ page: number; y: number }> = [];

  for (const item of items) {
    const clean = normalizeArabicDigits(item.str).trim();
    if (!clean) continue;
    if (
      PRINT_URL_RE.test(clean) ||
      PRINT_PAGE_NUM_RE.test(clean) ||
      PRINT_TIMESTAMP_RE.test(clean)
    ) {
      footerBands.push({ page: item.page, y: item.y });
    }
  }

  return items.filter((item) => {
    const clean = normalizeArabicDigits(item.str).trim();
    if (!clean) return false;
    if (
      PRINT_URL_RE.test(clean) ||
      PRINT_PAGE_NUM_RE.test(clean) ||
      PRINT_TIMESTAMP_RE.test(clean)
    ) {
      return false;
    }
    // Also remove split print-timestamp fragments (e.g. "30/08/2026, 8", ":", "32", "AM")
    // sitting on the exact same horizontal band (±2pt) as a detected print URL/footer
    const onFooterBand = footerBands.some(
      (b) => b.page === item.page && Math.abs(b.y - item.y) <= 2.5,
    );
    if (
      onFooterBand &&
      (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(clean) ||
        /^[:\d]{1,3}$/.test(clean) ||
        /^(?:AM|PM)$/i.test(clean))
    ) {
      return false;
    }
    return true;
  });
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function isLikelyCalendarYear(numStr: string): boolean {
  const n = Number(numStr);
  return (n >= 1435 && n <= 1465) || (n >= 2018 && n <= 2038);
}

function parseSessionTypeFromText(
  text: string,
  creditHours: number | null,
): ScheduleSessionTypeValue {
  const norm = normalizePdfText(text);
  const upper = norm.toUpperCase();
  if (
    upper.includes("LABORATORY") ||
    /\bLAB\b/.test(upper) ||
    matchesArabicKeyword(norm, ["معمل", "مختبر", "عملي"])
  ) {
    return "LABORATORY";
  }
  if (
    upper.includes("TUTORIAL") ||
    matchesArabicKeyword(norm, ["تمارين", "تدريب"])
  ) {
    return "TUTORIAL";
  }
  if (
    upper.includes("LECTURE") ||
    matchesArabicKeyword(norm, ["محاضرة", "نظري"])
  ) {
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

/** Extracts a plausible credit-hours number (0..40) positioned on a credit summary line. */
function extractReportedCreditsFromLine(raw: string): number | null {
  const norm = normalizePdfText(raw);
  const hasCreditCue =
    matchesArabicKeyword(norm, [
      "ساعات التسجيل",
      "الساعات المسجلة",
      "اجمالي الساعات",
      "مجموع الساعات",
      "ساعات مسجلة",
      "Total Hours",
      "وحدات",
    ]) || /\bregistered\s*:/i.test(norm);
  if (!hasCreditCue) return null;

  // Exclude Continuing Education Units ("التعليم المستمر : 0" / reversed "0 :رمتسملا ميلعتلا تادحو" / "CEU: 0")
  const withoutCeu = norm
    .replace(/(?:وحدات\s*)?التعليم\s+المستمر\s*[:|]?\s*\d+(?:\.\d+)?\s*:?/g, " ")
    .replace(/\d+(?:\.\d+)?\s*[:|]?\s*(?:وحدات\s*)?التعليم\s+المستمر/g, " ")
    .replace(/\d+(?:\.\d+)?\s*[:|]?\s*رمتسملا\s+ميلعتلا(?:\s+تادحو)?/g, " ")
    .replace(/(?:تادحو\s+)?ميلعتلا\s+رمتسملا\s*[:|]?\s*\d+(?:\.\d+)?\s*:?/g, " ")
    .replace(/\bceu\s*[:|]?\s*\d+(?:\.\d+)?/gi, " ");

  // English Banner 9 SSB summary line: "Total Hours | Registered: 18 | Billing: 18 | CEU: 0"
  const enRegistered = /\bregistered\s*[:|]?\s*(\d{1,2}(?:\.\d+)?)\b/i.exec(withoutCeu);
  if (enRegistered) {
    const n = Number(enRegistered[1]);
    if (Number.isFinite(n) && n >= 0 && n <= 40) return n;
  }

  // Arabic Banner 9 SSB summary line (logical & visual-reversed): "مسجل | 21 :" or "21 :لجسم"
  const regAfter = /(?:مسجل|مسجله|لجسم|هلجسم)\s*[|:\s]*(\d{1,2}(?:\.\d+)?)\b/.exec(withoutCeu);
  if (regAfter) {
    const n = Number(regAfter[1]);
    if (Number.isFinite(n) && n >= 0 && n <= 40) return n;
  }
  const regBefore = /\b(\d{1,2}(?:\.\d+)?)\s*[|:\s]*(?:مسجل|مسجله|لجسم|هلجسم)/.exec(withoutCeu);
  if (regBefore) {
    const n = Number(regBefore[1]);
    if (Number.isFinite(n) && n >= 0 && n <= 40) return n;
  }

  const nums = [...withoutCeu.matchAll(/\b(\d{1,2}(?:\.\d+)?)\b/g)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 40);
  return nums[0] ?? null;
}

function makeTempId(idx: number): string {
  return `pdf-row-${idx + 1}`;
}

// ─── Model A: Banner 9 SSB Detail Parser (2-Layer Detection) ─────────────────

type SsbColumnKey = "name" | "details" | "credits" | "crn" | "meetings";

interface ColumnRange {
  key: SsbColumnKey;
  anchorX: number;
  minX: number;
  maxX: number;
}

function buildColumnRanges(anchors: Map<SsbColumnKey, number>): ColumnRange[] {
  const sortedCols = [...anchors.entries()]
    .map(([key, anchorX]) => ({ key, anchorX }))
    .sort((a, b) => a.anchorX - b.anchorX);

  return sortedCols.map((col, idx) => {
    const prev = sortedCols[idx - 1];
    const next = sortedCols[idx + 1];
    return {
      key: col.key,
      anchorX: col.anchorX,
      minX: prev ? (prev.anchorX + col.anchorX) / 2 : -Infinity,
      maxX: next ? (col.anchorX + next.anchorX) / 2 : Infinity,
    };
  });
}

const EXACT_EN_SSB_HEADER_TOKEN_RE = /^(?:title|course|details|credit|hours|credits|crn|meeting|times)$/i;

function isSsbHeaderToken(raw: string): boolean {
  const clean = normalizeArabicDigits(raw).trim();
  if (EXACT_EN_SSB_HEADER_TOKEN_RE.test(clean)) return true;
  return matchesArabicKeyword(raw, [
    "الاسم",
    "العنوان",
    "تفاصيل المقرر",
    "تفاصيل",
    "ساعات معتمدة",
    "معتمدة",
    "الرقم المرجعي للمقرر",
    "الرقم المرجعي",
    "للمقرر",
    "مواعيد الاجتماع",
    "مواعيد",
    "الاجتماع",
    "Course Details",
    "Credit Hours",
    "Meeting Times",
  ]);
}

function classifySsbHeaderItem(raw: string): SsbColumnKey | null {
  const norm = normalizePdfText(raw);
  if (!norm) return null;
  if (/^title$/i.test(norm) || matchesArabicKeyword(norm, ["الاسم", "العنوان"])) return "name";
  if (
    /^(?:course|details)$/i.test(norm) ||
    matchesArabicKeyword(norm, ["تفاصيل المقرر", "تفاصيل", "Course Details"])
  ) {
    return "details";
  }
  if (
    /^(?:credit|hours|credits)$/i.test(norm) ||
    matchesArabicKeyword(norm, ["ساعات معتمدة", "ساعات", "معتمدة", "Credit Hours"])
  ) {
    return "credits";
  }
  if (/^crn$/i.test(norm) || matchesArabicKeyword(norm, ["الرقم المرجعي", "المرجعي", "للمقرر"])) {
    return "crn";
  }
  if (
    /^(?:meeting|times)$/i.test(norm) ||
    matchesArabicKeyword(norm, ["مواعيد الاجتماع", "مواعيد", "الاجتماع", "Meeting Times"])
  ) {
    return "meetings";
  }
  return null;
}

const GLUED_CRN_DATE_RE =
  /^(\d{4,6})\s*(\d{2}\/\d{2}\/\d{4}\s*[-–]\s*\d{2}\/\d{2}\/\d{4}.*)$/;

/**
 * Android Skia/PDF Banner 9 English mobile print emits CRN + Gregorian date range
 * as a single text run (e.g. "10286 08/23/2026 - 01/04/2027" at x=234.6).
 * Splits such runs into distinct CRN and Meeting Times tokens with proportional X positions.
 */
function splitGluedCrnDateItems(items: readonly PdfTextItem[]): PdfTextItem[] {
  const result: PdfTextItem[] = [];
  for (const item of items) {
    const clean = normalizeArabicDigits(item.str).trim();
    const m = GLUED_CRN_DATE_RE.exec(clean);
    if (m && !isLikelyCalendarYear(m[1])) {
      const crnStr = m[1];
      const dateStr = m[2].trim();
      const totalLen = Math.max(1, clean.length);
      const dateOffsetFrac = Math.max(0.18, Math.min(0.45, clean.indexOf(dateStr) / totalLen));
      const crnWidth = item.width > 0 ? Math.max(16, item.width * (crnStr.length / totalLen)) : 22;
      const dateX = item.width > 0 ? item.x + item.width * dateOffsetFrac : item.x + 25;
      const dateWidth = Math.max(10, item.x + item.width - dateX);

      result.push({
        ...item,
        str: crnStr,
        width: crnWidth,
      });
      result.push({
        ...item,
        x: dateX,
        width: dateWidth,
        str: dateStr,
      });
      continue;
    }
    result.push(item);
  }
  return result;
}

const ENGLISH_SSB_HEADER_SUBPATTERNS: Array<{ key: SsbColumnKey; re: RegExp }> = [
  { key: "name", re: /\btitle\b/i },
  { key: "details", re: /\bcourse\s+details\b/i },
  { key: "credits", re: /\bcredit\s+hours\b/i },
  { key: "crn", re: /\bcrn\b/i },
  { key: "meetings", re: /\bmeeting\s+times\b/i },
];

/**
 * Splits a merged English LTR header token (e.g. "Credit Hours CRN Meeting Times")
 * into virtual sub-items positioned proportionally by character offset.
 */
function expandMergedEnglishSsbHeaderItem(item: PdfTextItem): PdfTextItem[] {
  const s = item.str;
  if (hasArabicChars(s)) return [item];

  const hits: Array<{ key: SsbColumnKey; index: number; length: number; text: string }> = [];
  for (const pat of ENGLISH_SSB_HEADER_SUBPATTERNS) {
    const m = pat.re.exec(s);
    if (m) {
      hits.push({ key: pat.key, index: m.index, length: m[0].length, text: m[0] });
    }
  }
  if (hits.length < 2) return [item];

  const totalLen = Math.max(1, s.length);
  const totalWidth = item.width > 0 ? item.width : totalLen * 4.5;
  return hits
    .sort((a, b) => a.index - b.index)
    .map((h) => ({
      ...item,
      x: item.x + (h.index / totalLen) * totalWidth,
      width: (h.length / totalLen) * totalWidth,
      str: h.text,
    }));
}

/** Layer 1: Tolerant multi-line (±24pt) Arabic/English header detection on page 1. */
function detectSsbColumnsLayer1(
  lines: readonly VisualLine[],
): {
  anchors: Map<SsbColumnKey, number>;
  useRightEdge: boolean;
  headerPage: number;
  headerY: number;
} | null {
  const page1Lines = lines.filter((l) => l.page === 1);
  const searchLines = page1Lines.length > 0 ? page1Lines : lines;

  for (const line of searchLines) {
    const hasHeaderCue = matchesArabicKeyword(line.text, [
      "الرقم المرجعي",
      "مواعيد الاجتماع",
      "تفاصيل المقرر",
      "ساعات معتمدة",
      "Course Details",
      "Credit Hours",
      "Meeting Times",
      "CRN",
    ]);
    if (!hasHeaderCue) continue;

    // Collect header items within ±24pt vertically to capture 2-line wrapped headers
    const rawHeaderItems = searchLines
      .filter((l) => l.page === line.page && Math.abs(l.y - line.y) <= 24)
      .flatMap((l) => l.items)
      .flatMap(expandMergedEnglishSsbHeaderItem);

    const headerItems = rawHeaderItems.filter((item) => classifySsbHeaderItem(item.str) !== null);

    const itemsByKey = new Map<SsbColumnKey, PdfTextItem[]>();
    for (const item of headerItems) {
      const key = classifySsbHeaderItem(item.str);
      if (!key) continue;
      const arr = itemsByKey.get(key) ?? [];
      arr.push(item);
      itemsByKey.set(key, arr);
    }

    if (itemsByKey.size >= 3) {
      // Determine RTL vs LTR layout from name/details vs meetings/crn
      const nameItems = itemsByKey.get("name") ?? itemsByKey.get("details") ?? [];
      const meetItems = itemsByKey.get("meetings") ?? itemsByKey.get("crn") ?? [];
      const nameMed = median(nameItems.map(itemCenterX));
      const meetMed = median(meetItems.map(itemCenterX));
      const useRightEdge = nameMed !== null && meetMed !== null ? nameMed > meetMed : true;

      const anchors = new Map<SsbColumnKey, number>();
      for (const [k, kItems] of itemsByKey.entries()) {
        // RTL Banner 9 SSB aligns columns on rightEdge (x + width); LTR aligns on leftEdge (x)
        const coords = kItems.map((it) => (useRightEdge ? itemRightEdge(it) : it.x));
        const m = useRightEdge ? Math.max(...coords) : Math.min(...coords);
        if (Number.isFinite(m)) anchors.set(k, m);
      }

      // Lowest Y of the header band so data begins strictly below the wrapped header
      const lowestHeaderY = Math.min(...headerItems.map((i) => i.y));
      return { anchors, useRightEdge, headerPage: line.page, headerY: lowestHeaderY };
    }
  }
  return null;
}

const SSB_COURSE_CODE_RE = /\b[A-Za-z]{2,6}\s*-?\s*\d{3,4}[A-Za-z]?\b/;
const SSB_DECIMAL_CREDIT_RE = /^\d+\.\d$/;
const SSB_INT_CREDIT_RE = /^[0-6](?:\.0+)?$/;
const SSB_CRN_RE = /^\d{4,6}$/;
const SSB_TIME_TOKEN_RE = /\d{1,2}\s*:\s*\d{2}/;

/**
 * Layer 2: ASCII data-anchor fallback column detector for Banner 9 SSB.
 * Infers all 5 column X anchors from reliable ASCII tokens on pages 1–2 when Arabic headers
 * are mangled, fragmented, or incomplete. Uses right-edge alignment for RTL Banner layouts.
 */
function detectSsbColumnsLayer2(
  boundedItems: readonly PdfTextItem[],
  partialHeader: {
    anchors: Map<SsbColumnKey, number>;
    useRightEdge: boolean;
    headerPage: number;
    headerY: number;
  } | null,
): {
  columns: ColumnRange[];
  useRightEdge: boolean;
  headerPage: number;
  headerY: number;
} | null {
  const scanItems = boundedItems.filter((i) => i.page <= 2);

  // 1. Find courseDetails tokens (e.g. "SHAR 220", "LAW 230", "HIST 180")
  const detailItems = scanItems.filter((i) => {
    const clean = normalizeArabicDigits(i.str).trim();
    if (!SSB_COURSE_CODE_RE.test(clean)) return false;
    if (/uoh\.edu\.sa|http/i.test(clean)) return false;
    if (SSB_TIME_TOKEN_RE.test(clean)) return false;
    return true;
  });

  if (detailItems.length === 0 && !partialHeader) return null;

  const nearDetailRow = (item: PdfTextItem) =>
    detailItems.length === 0 ||
    detailItems.some((d) => d.page === item.page && Math.abs(d.y - item.y) <= 24);

  // 2. Meetings: time tokens (HH:MM) or 3-segment comma locations
  const meetingItems = scanItems.filter((i) => {
    const clean = normalizeArabicDigits(i.str).trim();
    if (/reg\.uoh\.edu\.sa|http/i.test(clean)) return false;
    return SSB_TIME_TOKEN_RE.test(clean) || isLikelyLocationLine(clean);
  });

  // Determine RTL vs LTR layout
  const rawDetailsCenter = median(detailItems.map(itemCenterX));
  const rawMeetingCenter = median(meetingItems.map(itemCenterX));
  const useRightEdge =
    partialHeader?.useRightEdge ??
    (rawDetailsCenter !== null && rawMeetingCenter !== null
      ? rawDetailsCenter > rawMeetingCenter
      : true);

  const coordOf = (item: PdfTextItem) => (useRightEdge ? itemRightEdge(item) : item.x);
  const anchors = new Map<SsbColumnKey, number>(partialHeader?.anchors ?? []);

  const detailsX = median(detailItems.map(coordOf));
  if (detailsX !== null) {
    anchors.set("details", detailsX);
  }

  // 3. Credits: prefer decimal tokens like 2.0, 3.0, 0.0, 4.0 near detail rows
  const decimalCreditItems = scanItems.filter((i) => {
    const clean = normalizeArabicDigits(i.str).trim();
    if (!SSB_DECIMAL_CREDIT_RE.test(clean)) return false;
    if (!nearDetailRow(i)) return false;
    if (detailsX !== null && Math.abs(coordOf(i) - detailsX) < 15) return false;
    return true;
  });
  const fallbackCreditItems =
    decimalCreditItems.length > 0
      ? decimalCreditItems
      : scanItems.filter((i) => {
          const clean = normalizeArabicDigits(i.str).trim();
          if (!SSB_INT_CREDIT_RE.test(clean)) return false;
          if (!nearDetailRow(i)) return false;
          if (detailsX !== null && Math.abs(coordOf(i) - detailsX) < 15) return false;
          return true;
        });
  const creditsX = median(fallbackCreditItems.map(coordOf));
  if (creditsX !== null && (!anchors.has("credits") || decimalCreditItems.length > 0)) {
    anchors.set("credits", creditsX);
  }

  // 4. CRN: 4–6 digit numbers excluding calendar years (1448, 2026, 2027) near detail rows
  const crnItems = scanItems.filter((i) => {
    const clean = normalizeArabicDigits(i.str).trim();
    if (!SSB_CRN_RE.test(clean) || isLikelyCalendarYear(clean)) return false;
    if (!nearDetailRow(i)) return false;
    if (detailsX !== null && Math.abs(coordOf(i) - detailsX) < 15) return false;
    if (creditsX !== null && Math.abs(coordOf(i) - creditsX) < 12) return false;
    return true;
  });
  const crnX = median(crnItems.map(coordOf));
  if (crnX !== null) {
    anchors.set("crn", crnX);
  }

  const meetingX = median(meetingItems.map(coordOf));
  if (meetingX !== null) {
    anchors.set("meetings", meetingX);
  }

  // 5. Title/Name: outermost horizontal side of courseDetails opposite credits/crn/meetings
  if (!anchors.has("name") && anchors.has("details")) {
    const dX = anchors.get("details")!;
    const candidateNameItems = scanItems.filter((i) => {
      if (!nearDetailRow(i)) return false;
      const c = coordOf(i);
      const clean = normalizeArabicDigits(i.str).trim();
      if (!clean || /^\d+$/.test(clean) || SSB_TIME_TOKEN_RE.test(clean)) return false;
      return useRightEdge ? c > dX + 25 : c < dX - 25;
    });

    const detectedNameX = median(candidateNameItems.map(coordOf));
    if (detectedNameX !== null) {
      anchors.set("name", detectedNameX);
    } else {
      const step = Math.max(70, Math.abs(dX - (anchors.get("credits") ?? dX - 70)));
      anchors.set("name", useRightEdge ? dX + step : Math.max(20, dX - step));
    }
  }

  // Need at least crn or details + meetings to parse rows reliably
  if (anchors.size < 3 || (!anchors.has("crn") && !anchors.has("details"))) {
    return null;
  }

  const columns = buildColumnRanges(anchors);

  if (partialHeader) {
    return {
      columns,
      useRightEdge,
      headerPage: partialHeader.headerPage,
      headerY: partialHeader.headerY,
    };
  }

  // No full header band detected -> start below any recognizable header token above the top data anchor
  const page1Anchors = [...detailItems, ...crnItems].filter((i) => i.page === 1);
  const topDataY =
    page1Anchors.length > 0 ? Math.max(...page1Anchors.map((i) => i.y)) : 750;
  const page1HeaderAbove = boundedItems.filter(
    (i) => i.page === 1 && i.y > topDataY + 4 && i.y <= topDataY + 40 && isSsbHeaderToken(i.str),
  );
  const headerBottomY =
    page1HeaderAbove.length > 0
      ? Math.min(...page1HeaderAbove.map((i) => i.y))
      : topDataY + 14;

  return {
    columns,
    useRightEdge,
    headerPage: 1,
    headerY: headerBottomY,
  };
}

function assignSsbColumn(
  item: PdfTextItem,
  columns: readonly ColumnRange[],
  useRightEdge: boolean,
): SsbColumnKey {
  const xVal = useRightEdge ? itemRightEdge(item) : item.x;
  for (const col of columns) {
    if (xVal >= col.minX && xVal < col.maxX) {
      return col.key;
    }
  }
  let best = columns[0];
  let bestDist = Math.abs(xVal - best.anchorX);
  for (let i = 1; i < columns.length; i++) {
    const d = Math.abs(xVal - columns[i].anchorX);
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
const HIJRI_DATE_RE =
  /\b14\d{2}\b|\b\d{2}41\b|(?:محرم|صفر|ربيع|جماد|رجب|شعبان|رمضان|شوال|ذو\s*القعد|ذو\s*الحج|القعده|الحجه)/;
const HIJRI_MONTH_KEYWORDS = [
  "محرم",
  "صفر",
  "ربيع",
  "جماد",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "القعده",
  "الحجه",
] as const;
const TIME_PAIR_RE = /\d{1,2}\s*:\s*\d{2}.*\d{1,2}\s*:\s*\d{2}/;

function isHijriOrDateRangeLine(line: string): boolean {
  const norm = normalizePdfText(line);
  return (
    DATE_RANGE_RE.test(norm) ||
    HIJRI_DATE_RE.test(norm) ||
    (norm.includes("/") && matchesArabicKeyword(norm, HIJRI_MONTH_KEYWORDS))
  );
}

function cleanInstructorText(lines: readonly string[]): string | null {
  const joined = lines
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/د\s+\./g, "د.")
    .trim();

  if (!joined) return null;

  // Case 1 (RTL PDF): Banner renders `English / Arabic` as `"/ English Arabic"`
  const leadingSlashBilingual =
    /^\/+\s*([A-Za-z][^\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]+?)\s+([\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF].+)$/.exec(
      joined,
    );
  if (leadingSlashBilingual) {
    const enPart = leadingSlashBilingual[1].replace(/\s*\/+\s*$/g, "").trim();
    const arPart = normalizeArabicDisplaySegment(
      leadingSlashBilingual[2].replace(/^\s*\/+\s*|\s*\/+\s*$/g, ""),
    );
    if (enPart && arPart) {
      return `${enPart} / ${arPart}`.slice(0, 200);
    }
  }

  // Case 2 (LTR PDF sorted RTL by joinVisualLineItems): `"<Arabic> ENGLISH NAME /"`
  const trailingSlashBilingual =
    /^([\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF][^A-Za-z]+?)\s+([A-Za-z][^/]+?)\s*\/+$/.exec(
      joined,
    );
  if (trailingSlashBilingual) {
    const arPart = normalizeArabicDisplaySegment(trailingSlashBilingual[1]);
    const enPart = trailingSlashBilingual[2].trim();
    if (enPart && arPart) {
      return `${enPart} / ${arPart}`.slice(0, 200);
    }
  }

  // Case 3 (Already `"ENGLISH / <Arabic>"` — normalize Arabic Presentation Forms if present)
  const slashSplit = /^([^/]+?)\s*\/\s*(.+)$/.exec(joined);
  if (slashSplit) {
    const leftRaw = slashSplit[1].trim();
    const rightRaw = slashSplit[2].trim();
    const left = hasArabicChars(leftRaw) ? normalizeArabicDisplaySegment(leftRaw) : leftRaw;
    const right = hasArabicChars(rightRaw) ? normalizeArabicDisplaySegment(rightRaw) : rightRaw;
    if (left && right) {
      return `${left} / ${right}`.slice(0, 200);
    }
  }

  const stripped = joined.replace(/^\/+\s*|\s*\/+$/g, "").trim();
  if (!stripped) return null;
  const cleaned = hasArabicChars(stripped) ? normalizeArabicDisplaySegment(stripped) : stripped;
  return cleaned ? cleaned.slice(0, 200) : null;
}

const ONLINE_LOCATION_CUE_RE = /\bonline\b|blackboard|undeclared|remote|virtual|عن\s*بعد|بلاك\s*بورد/i;

function isLikelyLocationLine(line: string): boolean {
  const parts = line
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return false;
  if (line.includes("/")) return false;
  if (parts.length >= 3) return true;
  const last = parts[parts.length - 1];
  return (
    /\d/.test(last) ||
    ONLINE_LOCATION_CUE_RE.test(line) ||
    /male|female|building|campus|hall|lab/i.test(line) ||
    matchesArabicKeyword(line, ["مبنى", "مبني", "قاعة"])
  );
}

function isPureWeekdayLine(clean: string): boolean {
  const foundDays = parseDaysOfWeek(clean);
  if (foundDays.length === 0) return false;
  let stripped = normalizePdfText(clean);
  for (const entry of DAY_KEYWORDS) {
    for (const ar of entry.ar) {
      stripped = stripped.replace(new RegExp(ar, "g"), "");
      stripped = stripped.replace(new RegExp(reverseStringChars(ar), "g"), "");
    }
    for (const en of entry.en) {
      stripped = stripped.replace(new RegExp(en.source, "gi"), "");
    }
  }
  return stripped.replace(/[-–:|,/،\s]/g, "").length === 0;
}

function parseSsbMeetingBlocks(meetingItems: readonly PdfTextItem[]): ParsedMeetingBlock[] {
  const lines = groupIntoVisualLines(meetingItems, 3.5).filter((l) => l.text.length > 0);
  if (lines.length === 0) return [];

  const blocks: Array<{ lines: VisualLine[] }> = [];
  let current: VisualLine[] = [];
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
    const clean = normalizePdfText(line.text);
    const hasDate = isHijriOrDateRangeLine(clean);
    const hasTime = TIME_PAIR_RE.test(clean);
    const lineDays = parseDaysOfWeek(clean);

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
    let timeLine: VisualLine | null = null;
    let campus: string | null = null;
    let building: string | null = null;
    let room: string | null = null;
    let locationLine: VisualLine | null = null;

    // Pass 1: Extract days, time range, and location line (with its Y coordinate)
    for (const vLine of b.lines) {
      const clean = normalizeArabicDigits(vLine.text).trim();
      if (!clean) continue;
      if (isSsbHeaderToken(clean) && !isLikelyLocationLine(clean)) continue;

      if (isHijriOrDateRangeLine(clean)) {
        continue;
      }

      const foundDays = parseDaysOfWeek(clean);
      for (const d of foundDays) daysSet.add(d);

      const parsedTime: { startMinute: number; endMinute: number } | null = !timeRange
        ? parseArabic12hRange(clean)
        : null;
      if (parsedTime) {
        timeRange = parsedTime;
        timeLine = vLine;
        continue;
      }

      if (!locationLine && isLikelyLocationLine(clean)) {
        locationLine = vLine;
        const segs = clean
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (segs.length >= 3) {
          campus = segs[0].slice(0, 80);
          building = segs[1].slice(0, 80);
          room = segs.slice(2).join(", ").slice(0, 40);
        } else if (segs.length === 2) {
          if (ONLINE_LOCATION_CUE_RE.test(clean) || !/\d/.test(segs[1])) {
            campus = segs[0].slice(0, 80);
            building = segs[1].slice(0, 80);
            room = null;
          } else {
            building = segs[0].slice(0, 80);
            room = segs[1].slice(0, 40);
          }
        }
      }
    }

    // Pass 2: Extract instructor from lines strictly below locationLine (or below timeLine when
    // no location line is present, e.g. ARB 100 13). Explicitly skip dates, headers, days, times.
    const anchorLine = locationLine ?? timeLine;
    const instructorLines: string[] = [];
    if (anchorLine) {
      for (const vLine of b.lines) {
        const isBelowAnchor =
          vLine.page > anchorLine.page ||
          (vLine.page === anchorLine.page && vLine.y < anchorLine.y - 2);
        if (!isBelowAnchor) continue;

        const clean = normalizeArabicDigits(vLine.text).trim();
        if (!clean) continue;
        if (isHijriOrDateRangeLine(clean)) continue;
        if (isSsbHeaderToken(clean)) continue;
        if (TIME_PAIR_RE.test(clean)) continue;
        if (isPureWeekdayLine(clean)) continue;
        if (/^(none|tba|n\/a)$/i.test(clean) || matchesArabicKeyword(clean, ["غير محدد"])) continue;
        instructorLines.push(vLine.text.trim());
      }
    }

    const instructor = cleanInstructorText(instructorLines);

    return {
      days: [...daysSet],
      startMinute: timeRange?.startMinute ?? null,
      endMinute: timeRange?.endMinute ?? null,
      campus,
      building,
      room,
      instructor,
      rawText: b.lines.map((l) => l.text).join(" "),
    };
  });
}

function parseSsbCourseDetails(rawDetails: string): {
  courseCode: string | null;
  section: string | null;
  embeddedCredits: number | null;
} {
  const clean = normalizeArabicDigits(rawDetails).replace(/\s+/g, " ").trim();

  // Safety net for iOS Safari / Quartz glued credits in Course Details:
  // e.g. "PSYH 113 003 3.0", "ENGL 100 027 2.0", "EDUC 115 052 2.0", or zero-space "PSYH 113 0033.0"
  const oneLineWithCreditsSpace =
    /^([A-Za-z]{2,6})\s*[-_]?\s*(\d{3,4}[A-Za-z]?)\s+(\d{1,4})\s+(\d+\.\d)$/.exec(clean);
  if (oneLineWithCreditsSpace) {
    const creditsNum = Number(oneLineWithCreditsSpace[4]);
    return {
      courseCode: normalizeCourseCode(`${oneLineWithCreditsSpace[1]} ${oneLineWithCreditsSpace[2]}`),
      section: oneLineWithCreditsSpace[3],
      embeddedCredits: Number.isFinite(creditsNum) ? creditsNum : null,
    };
  }

  const oneLineWithCreditsGlued =
    /^([A-Za-z]{2,6})\s*[-_]?\s*(\d{3,4}[A-Za-z]?)\s+(\d{1,3})(\d\.\d)$/.exec(clean);
  if (oneLineWithCreditsGlued) {
    const creditsNum = Number(oneLineWithCreditsGlued[4]);
    return {
      courseCode: normalizeCourseCode(`${oneLineWithCreditsGlued[1]} ${oneLineWithCreditsGlued[2]}`),
      section: oneLineWithCreditsGlued[3],
      embeddedCredits: Number.isFinite(creditsNum) ? creditsNum : null,
    };
  }

  // Explicit 1-line Banner 9 pattern: "MATH 127 010", "ENGL 1004 002", "ARB 100 13", "IC 111 017"
  const oneLine = /^([A-Za-z]{2,6})\s*[-_]?\s*(\d{3,4}[A-Za-z]?)\s+(\d{1,4})$/.exec(clean);
  if (oneLine) {
    return {
      courseCode: normalizeCourseCode(`${oneLine[1]} ${oneLine[2]}`),
      section: oneLine[3],
      embeddedCredits: null,
    };
  }

  const codeMatch = /([A-Za-z]{2,6})\s*[-_]?\s*(\d{2,4}[A-Za-z]?)/.exec(clean);
  const courseCode = codeMatch ? normalizeCourseCode(`${codeMatch[1]} ${codeMatch[2]}`) : null;

  const withoutCode = codeMatch
    ? clean.slice(0, codeMatch.index) + " " + clean.slice(codeMatch.index + codeMatch[0].length)
    : clean;

  // Check if a trailing decimal credit leaked into details
  let embeddedCredits: number | null = null;
  const trailingCredit = /\b(\d+\.\d)\s*$/.exec(withoutCode.trim());
  const detailsForSec = trailingCredit
    ? (() => {
        const n = Number(trailingCredit[1]);
        if (Number.isFinite(n) && n >= 0 && n <= 12) embeddedCredits = n;
        return withoutCode.slice(0, trailingCredit.index);
      })()
    : withoutCode;

  const secMatch =
    /(?:الشعبة|الشعبه|section|sec\.?)[:\s-]*(\d{1,4})/i.exec(detailsForSec) ??
    /\b(\d{1,4})\b/.exec(detailsForSec);
  const section = secMatch ? secMatch[1] : null;

  return { courseCode, section, embeddedCredits };
}

function parseSsbDetailPdf(
  rawItems: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[],
): ParseSchedulePdfResult {
  const mergedItems = mergeAdjacentLineFragments(rawItems, 3);
  const items = splitGluedCrnDateItems(stripBrowserPrintFooterItems(mergedItems));
  const allLines = groupIntoVisualLines(items, 3.5);

  let detectedTermLabel: string | null = null;
  let reportedTotalCredits: number | null = null;

  for (const line of allLines) {
    if (!detectedTermLabel) {
      const enTerm =
        /\b((?:First|Second|Summer)\s+Semester\s+\d{4}(?:\s*\/\s*\d{4})?)\b/i.exec(line.text) ??
        /\b(Fall|Spring|Summer)\s+\d{4}\b/i.exec(line.text);
      if (enTerm) {
        detectedTermLabel = enTerm[1].trim();
      } else if (matchesArabicKeyword(line.text, ["الفصل الدراسي"]) && line.text.length <= 80) {
        detectedTermLabel = line.text.trim();
      }
    }
    if (reportedTotalCredits === null) {
      const n = extractReportedCreditsFromLine(line.text);
      if (n !== null) reportedTotalCredits = n;
    }
  }

  // Stop marker: stop before total-hours summary or visual weekly grid page
  let stopPage = Infinity;
  let stopY = -Infinity;

  for (const line of allLines) {
    const isStopLine =
      matchesArabicKeyword(line.text, [
        "هذا عرض عام لجدولك",
        "للعرض الاسبوعي",
        "اجمالي الساعات",
        "مجموع الساعات",
        "Total Hours",
      ]) ||
      /this\s+is\s+a\s+general\s+view\s+of\s+your\s+term\s+schedule/i.test(line.text) ||
      (matchesArabicKeyword(line.text, ["وحدات"]) &&
        matchesArabicKeyword(line.text, ["مسجل", "مسجله", "ساعات"]));

    if (isStopLine) {
      if (reportedTotalCredits === null) {
        const n = extractReportedCreditsFromLine(line.text) ?? extractNumber(line.text);
        if (n !== null && n <= 40) reportedTotalCredits = n;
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

  // Layer 1 (header-based) + Layer 2 (ASCII data-anchor fallback / completion)
  const layer1 = detectSsbColumnsLayer1(boundedLines);
  const detected =
    layer1 && layer1.anchors.size >= 5
      ? {
          columns: buildColumnRanges(layer1.anchors),
          useRightEdge: layer1.useRightEdge,
          headerPage: layer1.headerPage,
          headerY: layer1.headerY,
        }
      : detectSsbColumnsLayer2(boundedItems, layer1) ??
        (layer1
          ? {
              columns: buildColumnRanges(layer1.anchors),
              useRightEdge: layer1.useRightEdge,
              headerPage: layer1.headerPage,
              headerY: layer1.headerY,
            }
          : null);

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
      warnings: [
        ...initialWarnings,
        { code: "UNSUPPORTED_OR_SCANNED_PDF", detail: "Could not locate Banner 9 SSB table columns" },
      ],
    };
  }

  const { columns, useRightEdge, headerPage, headerY } = detected;

  // Keep items strictly below the page-1 table header (continuing seamlessly into page 2+)
  const tableItems = boundedItems.filter((item) => {
    if (item.page < headerPage) return false;
    if (item.page === headerPage && item.y >= headerY - 4) return false;
    const raw = item.str.trim();
    if (!raw) return false;
    if (/^\d+\s*\/\s*\d+$/.test(normalizeArabicDigits(raw))) return false;
    return true;
  });

  // Identify course row anchors via CRN column (fallback to courseDetails code anchors if needed)
  interface RowAnchor {
    crn: string | null;
    page: number;
    y: number;
  }

  const rowAnchors: RowAnchor[] = [];
  for (const item of tableItems) {
    if (assignSsbColumn(item, columns, useRightEdge) !== "crn") continue;
    const clean = normalizeArabicDigits(item.str).trim();
    if (SSB_CRN_RE.test(clean) && !isLikelyCalendarYear(clean)) {
      const dup = rowAnchors.some((a) => a.page === item.page && Math.abs(a.y - item.y) <= 6);
      if (!dup) {
        rowAnchors.push({ crn: clean, page: item.page, y: item.y });
      }
    }
  }

  // Secondary anchor scan from courseDetails in case any row missed a CRN token
  for (const item of tableItems) {
    if (assignSsbColumn(item, columns, useRightEdge) !== "details") continue;
    const clean = normalizeArabicDigits(item.str).trim();
    if (!SSB_COURSE_CODE_RE.test(clean)) continue;
    const hasNearbyAnchor = rowAnchors.some(
      (a) => a.page === item.page && Math.abs(a.y - item.y) <= 18,
    );
    if (!hasNearbyAnchor) {
      rowAnchors.push({ crn: null, page: item.page, y: item.y });
    }
  }

  rowAnchors.sort((a, b) => (a.page !== b.page ? a.page - b.page : b.y - a.y));

  interface CourseBucket {
    anchor: RowAnchor;
    byCol: Record<SsbColumnKey, PdfTextItem[]>;
  }

  const buckets: CourseBucket[] = rowAnchors.map((anchor) => ({
    anchor,
    byCol: { name: [], details: [], credits: [], crn: [], meetings: [] },
  }));

  if (buckets.length > 0) {
    const anchorsByPage = new Map<number, number[]>();
    buckets.forEach((b, idx) => {
      const list = anchorsByPage.get(b.anchor.page) ?? [];
      list.push(idx);
      anchorsByPage.set(b.anchor.page, list);
    });

    for (const item of tableItems) {
      // Skip repeated header cells on page 2+
      if (isSsbHeaderToken(item.str)) {
        continue;
      }

      const pageBucketIndices = anchorsByPage.get(item.page) ?? [];
      let chosenIdx = -1;

      if (pageBucketIndices.length > 0) {
        const firstAnchor = buckets[pageBucketIndices[0]].anchor;
        if (item.y > firstAnchor.y + 12) {
          // Continuation of the last course from the previous page (including mid-block page splits)
          const prevIdx = pageBucketIndices[0] - 1;
          chosenIdx = prevIdx >= 0 ? prevIdx : pageBucketIndices[0];
        } else {
          chosenIdx = pageBucketIndices[0];
          for (let k = 0; k < pageBucketIndices.length; k++) {
            const idx = pageBucketIndices[k];
            const anchorY = buckets[idx].anchor.y;
            if (item.y <= anchorY + 12) {
              chosenIdx = idx;
            }
          }
        }
      } else {
        for (let idx = buckets.length - 1; idx >= 0; idx--) {
          if (buckets[idx].anchor.page < item.page) {
            chosenIdx = idx;
            break;
          }
        }
      }

      if (chosenIdx >= 0) {
        const col = assignSsbColumn(item, columns, useRightEdge);
        buckets[chosenIdx].byCol[col].push(item);
      }
    }
  }

  const entries: ParsedScheduleEntry[] = [];
  let rowCounter = 0;

  for (const bucket of buckets) {
    const detailsText = groupIntoVisualLines(bucket.byCol.details, 3.5)
      .map((l) => l.text)
      .join(" ");
    const parsedDetails = parseSsbCourseDetails(detailsText);
    let courseCode = parsedDetails.courseCode;
    let section = parsedDetails.section;
    let embeddedCredits = parsedDetails.embeddedCredits;

    const nameLines = groupIntoVisualLines(bucket.byCol.name, 3.5);
    let courseName = nameLines
      .map((l) => l.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    // Defensive safety net: if courseCode (+ section + credits) leaked into courseName
    // (e.g. "Work Values and Ethics EDUC 115 052 2.0" or "LAW 129 007 Introduction To Islamic Governance"), split cleanly
    if (!courseCode && courseName) {
      const trailingDetailsMatch =
        /^(.+?)\s+([A-Z]{2,6}\s*-?\s*\d{3,4}[A-Z]?)\s+(\d{1,4})(?:\s*(\d\.\d))?$/.exec(courseName);
      if (trailingDetailsMatch) {
        courseName = trailingDetailsMatch[1].trim();
        courseCode = normalizeCourseCode(trailingDetailsMatch[2]);
        section = section ?? trailingDetailsMatch[3];
        if (embeddedCredits === null && trailingDetailsMatch[4]) {
          const n = Number(trailingDetailsMatch[4]);
          if (Number.isFinite(n)) embeddedCredits = n;
        }
      } else {
        const prefixDetailsMatch =
          /^([A-Z]{2,6}\s*-?\s*\d{3,4}[A-Z]?)(?:\s+(\d{1,4}))?\s+(.+)$/.exec(courseName);
        if (prefixDetailsMatch) {
          courseCode = normalizeCourseCode(prefixDetailsMatch[1]);
          if (prefixDetailsMatch[2]) section = section ?? prefixDetailsMatch[2];
          courseName = prefixDetailsMatch[3].trim();
        }
      }
    }

    if (!courseName) {
      courseName =
        courseCode || (bucket.anchor.crn ? `CRN ${bucket.anchor.crn}` : "Untitled Course");
    }

    const creditsText = groupIntoVisualLines(bucket.byCol.credits, 3.5)
      .map((l) => l.text)
      .join(" ");
    const creditHours = extractNumber(creditsText) ?? embeddedCredits;

    const crnText = groupIntoVisualLines(bucket.byCol.crn, 3.5)
      .map((l) => l.text)
      .join(" ");
    const crnMatch = /\b(\d{4,6})\b/.exec(normalizeArabicDigits(crnText));
    const crn = bucket.anchor.crn ?? (crnMatch && !isLikelyCalendarYear(crnMatch[1]) ? crnMatch[1] : null);

    const blocks = parseSsbMeetingBlocks(bucket.byCol.meetings);

    if (blocks.length === 0) {
      const reviewReasons = ["ROW_MISSING_DAY", "ROW_MISSING_TIME", "ROW_MISSING_LOCATION"];
      entries.push({
        tempId: makeTempId(rowCounter++),
        crn,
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
        isOnline: false,
        instructor: null,
        needsReview: true,
        reviewReasons,
      });
      continue;
    }

    for (const block of blocks) {
      const days: Array<ScheduleDayOfWeek | null> = block.days.length > 0 ? block.days : [null];
      const sessionType = parseSessionTypeFromText(`${detailsText} ${block.rawText}`, creditHours);
      const missingLocation =
        !block.campus?.trim() && !block.building?.trim() && !block.room?.trim();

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
        const blockingNeedsReview = reviewReasons.length > 0;
        if (missingLocation) {
          // Informational non-blocking hint (does NOT flip needsReview to true)
          reviewReasons.push("ROW_MISSING_LOCATION");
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
          startMinute: block.startMinute,
          endMinute: block.endMinute,
          campus: block.campus,
          building: block.building,
          room: block.room,
          isOnline: isOnlineScheduleEntry({
            campus: block.campus,
            building: block.building,
            room: block.room,
          }),
          instructor: block.instructor,
          needsReview: blockingNeedsReview,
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

// ─── Model B: Banner Classic Grid Parser (`ywlkssch`) — 2-Layer Detection ────

interface ClassicDayColumn {
  day: ScheduleDayOfWeek;
  centerX: number;
}

const CLASSIC_DAY_ORDER: readonly ScheduleDayOfWeek[] = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
];

const CLASSIC_DAY_LABELS: Array<{ day: ScheduleDayOfWeek; keyword: string }> = [
  { day: "SATURDAY", keyword: "السبت" },
  { day: "SUNDAY", keyword: "الاحد" },
  { day: "MONDAY", keyword: "الاثنين" },
  { day: "TUESDAY", keyword: "الثلاثاء" },
  { day: "WEDNESDAY", keyword: "الاربعاء" },
  { day: "THURSDAY", keyword: "الخميس" },
  { day: "FRIDAY", keyword: "الجمعه" },
];

/** Layer 1: Tolerant 7-day header detection using merged fragments & proportional word splitting. */
function detectClassicDayColumnsLayer1(
  lines: readonly VisualLine[],
  tableIsRtl: boolean | null,
): {
  dayColumns: ClassicDayColumn[];
  headerPage: number;
  headerY: number;
  zoneMinX: number;
  zoneMaxX: number;
  otherColumns: Map<string, number>;
} | null {
  for (const line of lines) {
    const matchedDayCount = CLASSIC_DAY_LABELS.filter((d) =>
      matchesArabicKeyword(line.text, [d.keyword]),
    ).length;
    if (matchedDayCount < 4) continue;

    const headerItems = lines
      .filter(
        (l) =>
          l.page === line.page &&
          Math.abs(l.y - line.y) <= 14 &&
          extractClassicRowCandidate(l) === null,
      )
      .flatMap((l) => l.items);

    const dayColumns: ClassicDayColumn[] = [];
    const otherColumns = new Map<string, number>();

    // Determine direction from separate Saturday/Friday headers if present, otherwise use tableIsRtl
    let satX: number | null = null;
    let friX: number | null = null;
    for (const item of headerItems) {
      if (matchesArabicKeyword(item.str, ["السبت"]) && !matchesArabicKeyword(item.str, ["الجمعه"])) {
        satX = itemCenterX(item);
      }
      if (matchesArabicKeyword(item.str, ["الجمعه"]) && !matchesArabicKeyword(item.str, ["السبت"])) {
        friX = itemCenterX(item);
      }
    }
    const headerIsRtl =
      satX !== null && friX !== null ? satX > friX : (tableIsRtl ?? true);

    for (const item of headerItems) {
      const normStr = normalizePdfText(item.str);
      if (!normStr) continue;

      const matchedDays = CLASSIC_DAY_LABELS.filter((d) =>
        matchesArabicKeyword(normStr, [d.keyword]),
      );
      if (matchedDays.length === 1) {
        dayColumns.push({ day: matchedDays[0].day, centerX: itemCenterX(item) });
        continue;
      }
      if (matchedDays.length > 1) {
        // Split on whitespace using raw words (including adjacent non-day column labels like
        // "الوحدات" and "الوقت" so their horizontal spans are proportionally accounted for).
        const rawWords = item.str
          .replace(BIDI_INVISIBLE_RE, "")
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        const wordDays = rawWords.map((w) => {
          const found = CLASSIC_DAY_LABELS.find((d) => matchesArabicKeyword(w, [d.keyword]));
          return found?.day ?? null;
        });
        const satWordIdx = wordDays.indexOf("SATURDAY");
        const friWordIdx = wordDays.indexOf("FRIDAY");

        // Determine whether rawWords[0] sits at the RIGHT edge or LEFT edge of `item`
        let wordsMapRightToLeft = headerIsRtl;
        if (satWordIdx >= 0 && friWordIdx >= 0 && satWordIdx !== friWordIdx) {
          if (headerIsRtl) {
            // RTL table: Saturday on RIGHT, Friday on LEFT
            wordsMapRightToLeft = satWordIdx < friWordIdx;
          } else {
            // LTR table: Saturday on LEFT, Friday on RIGHT
            wordsMapRightToLeft = satWordIdx > friWordIdx;
          }
        }

        const totalWidth = item.width > 0 ? item.width : rawWords.length * 24;
        const weights = rawWords.map((w) => Math.max(1, [...w].length));
        const totalWeight =
          weights.reduce((acc, w) => acc + w, 0) + Math.max(0, rawWords.length - 1);

        let cursor = 0;
        for (let k = 0; k < rawWords.length; k++) {
          const wLen = weights[k];
          const midFrac = (cursor + wLen / 2) / Math.max(1, totalWeight);
          const centerX = wordsMapRightToLeft
            ? item.x + totalWidth * (1 - midFrac)
            : item.x + totalWidth * midFrac;
          const day = wordDays[k];
          if (day) {
            dayColumns.push({ day, centerX });
          } else if (matchesArabicKeyword(rawWords[k], ["الوحدات", "الساعات"])) {
            otherColumns.set("credits", centerX);
          }
          cursor += wLen + 1;
        }
        continue;
      }

      const cx = itemCenterX(item);
      if (matchesArabicKeyword(normStr, ["الرقم المرجعي", "المرجعي"])) {
        otherColumns.set("crn", cx);
      } else if (matchesArabicKeyword(normStr, ["الشعبة"])) {
        if (!otherColumns.has("section")) otherColumns.set("section", cx);
      } else if (matchesArabicKeyword(normStr, ["المبني"])) {
        otherColumns.set("building", cx);
      } else if (matchesArabicKeyword(normStr, ["الغرفة"])) {
        otherColumns.set("room", cx);
      } else if (matchesArabicKeyword(normStr, ["النوع"])) {
        otherColumns.set("type", cx);
      } else if (matchesArabicKeyword(normStr, ["الساعات", "الوحدات"])) {
        otherColumns.set("credits", cx);
      } else if (matchesArabicKeyword(normStr, ["رمز المقرر", "الرمز", "المقرر"])) {
        otherColumns.set("code", cx);
      } else if (matchesArabicKeyword(normStr, ["اسم المقرر", "اسم المادة", "اسم"])) {
        otherColumns.set("name", cx);
      }
    }

    const uniqueDays = new Map<ScheduleDayOfWeek, ClassicDayColumn>();
    for (const col of dayColumns) {
      if (!uniqueDays.has(col.day)) uniqueDays.set(col.day, col);
    }

    const sortedDays = [...uniqueDays.values()].sort((a, b) => a.centerX - b.centerX);
    if (sortedDays.length < 4) continue;

    const gaps: number[] = [];
    for (let i = 1; i < sortedDays.length; i++) {
      gaps.push(sortedDays[i].centerX - sortedDays[i - 1].centerX);
    }
    const avgGap = gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 22;
    const halfGap = Math.max(8, avgGap / 2);

    return {
      dayColumns: sortedDays,
      headerPage: line.page,
      headerY: Math.min(...headerItems.map((i) => i.y)),
      zoneMinX: sortedDays[0].centerX - halfGap,
      zoneMaxX: sortedDays[sortedDays.length - 1].centerX + halfGap,
      otherColumns,
    };
  }

  return null;
}

function buildEqualWeekdayBins(
  zoneMinX: number,
  zoneMaxX: number,
  isRtl: boolean,
): ClassicDayColumn[] {
  const width = Math.max(7, zoneMaxX - zoneMinX);
  const step = width / 7;
  const cols: ClassicDayColumn[] = CLASSIC_DAY_ORDER.map((day, i) => ({
    day,
    centerX: isRtl ? zoneMaxX - step * (i + 0.5) : zoneMinX + step * (i + 0.5),
  }));
  return cols.sort((a, b) => a.centerX - b.centerX);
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

const CLASSIC_COURSE_CODE_RE = /\b([A-Za-z]{2,6})\s*[-_]\s*(\d{2,4}[A-Za-z]?)\b/;
const CLASSIC_TIME_RE = /\b(\d{1,2}:\d{2})\b/g;
const CLASSIC_TYPE_RE = /\b(LECTURE|LABORATORY|TUTORIAL)\b/i;

interface ClassicRowCandidate {
  line: VisualLine;
  codeItem: PdfTextItem | null;
  courseCode: string | null;
  timeItems: Array<{ item: PdfTextItem; minute: number; raw: string }>;
  typeItem: PdfTextItem | null;
  crnItem: PdfTextItem | null;
  sectionItem: PdfTextItem | null;
  creditsItem: PdfTextItem | null;
}

function extractClassicRowCandidate(line: VisualLine): ClassicRowCandidate | null {
  const normLine = normalizePdfText(line.text);
  if (!normLine) return null;
  if (/ssome\.uoh\.edu\.sa|ywlkssch/i.test(line.text)) return null;
  if (matchesArabicKeyword(normLine, ["ساعات التسجيل", "الرقم الجامعي"])) return null;

  let codeItem: PdfTextItem | null = null;
  let courseCode: string | null = null;
  let typeItem: PdfTextItem | null = null;
  const timeItems: Array<{ item: PdfTextItem; minute: number; raw: string }> = [];

  for (const item of line.items) {
    const clean = normalizeArabicDigits(item.str).trim();
    if (!clean) continue;

    if (!codeItem) {
      const cm = CLASSIC_COURSE_CODE_RE.exec(clean);
      if (cm) {
        codeItem = item;
        courseCode = normalizeCourseCode(`${cm[1]} ${cm[2]}`);
      }
    }

    if (!typeItem && (CLASSIC_TYPE_RE.test(clean) || matchesArabicKeyword(clean, ["محاضرة", "معمل", "مختبر", "تمارين"]))) {
      typeItem = item;
    }

    const tMatches = [...clean.matchAll(CLASSIC_TIME_RE)];
    for (const tm of tMatches) {
      try {
        const m = parseTime24hToMinute(tm[1]);
        timeItems.push({ item, minute: m, raw: tm[1] });
      } catch {
        // Ignore out-of-range clock-like tokens
      }
    }
  }

  // Also check joined line text in case course code had spaces (e.g. "SHAR 220")
  if (!courseCode) {
    const fallbackCode = /\b([A-Za-z]{2,6})\s+(\d{3,4}[A-Za-z]?)\b/.exec(
      normalizeArabicDigits(line.text),
    );
    if (fallbackCode) {
      courseCode = normalizeCourseCode(`${fallbackCode[1]} ${fallbackCode[2]}`);
      codeItem =
        line.items.find((i) => normalizeArabicDigits(i.str).includes(fallbackCode[1])) ?? null;
    }
  }

  const crnFallback = /\b(\d{4,6})\b/.exec(normalizeArabicDigits(line.text));
  const looksLikeRow =
    Boolean(courseCode) || timeItems.length >= 2 || (Boolean(crnFallback) && Boolean(typeItem));

  if (!looksLikeRow) return null;

  return {
    line,
    codeItem,
    courseCode,
    timeItems,
    typeItem,
    crnItem: null,
    sectionItem: null,
    creditsItem: null,
  };
}

function parseClassicGridPdf(
  rawItems: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[],
  graphicMarks: readonly PdfGraphicMark[] = [],
): ParseSchedulePdfResult {
  const mergedItems = mergeAdjacentLineFragments(rawItems, 3);
  const items = stripBrowserPrintFooterItems(mergedItems);
  const allLines = groupIntoVisualLines(items, 4);

  let studentUniversityId: string | null = null;
  let reportedTotalCredits: number | null = null;
  let detectedTermLabel: string | null = null;

  for (const line of allLines) {
    const clean = normalizeArabicDigits(line.text);

    if (
      !studentUniversityId &&
      (matchesArabicKeyword(line.text, ["الرقم الجامعي"]) ||
        (matchesArabicKeyword(line.text, ["الاسم"]) && /\b\d{8,10}\b/.test(clean)))
    ) {
      const m = /\b(\d{6,12})\b/.exec(clean);
      if (m) studentUniversityId = m[1];
    }
    if (reportedTotalCredits === null) {
      const n = extractReportedCreditsFromLine(line.text);
      if (n !== null) reportedTotalCredits = n;
    }
    if (!detectedTermLabel && matchesArabicKeyword(line.text, ["الفصل الدراسي"])) {
      detectedTermLabel = line.text.trim().slice(0, 100);
    }
  }

  // Preliminary scan of ASCII row anchors to infer table direction (RTL vs LTR) before Layer 1
  const prelimRowCandidates: ClassicRowCandidate[] = [];
  for (const line of allLines) {
    const matchedHeaderDays = CLASSIC_DAY_LABELS.filter((d) =>
      matchesArabicKeyword(line.text, [d.keyword]),
    ).length;
    if (matchedHeaderDays >= 3) continue;
    const cand = extractClassicRowCandidate(line);
    if (cand) prelimRowCandidates.push(cand);
  }

  const prelimCodeXs = prelimRowCandidates
    .map((r) => (r.codeItem ? itemCenterX(r.codeItem) : null))
    .filter((v): v is number => v !== null);
  const prelimTimeXs = prelimRowCandidates.flatMap((r) =>
    r.timeItems.map((t) => itemCenterX(t.item)),
  );
  const prelimMedianCodeX = median(prelimCodeXs);
  const prelimMedianTimeX = median(prelimTimeXs);
  const prelimTableIsRtl =
    prelimMedianCodeX !== null && prelimMedianTimeX !== null
      ? prelimMedianCodeX > prelimMedianTimeX
      : null;

  // Layer 1: Header-based 7-day column detection (informed by table direction)
  const headerLayer1 = detectClassicDayColumnsLayer1(allLines, prelimTableIsRtl);

  // Scan all candidate course rows directly from ASCII anchors (works even if Layer 1 failed)
  const candidateDataLines = allLines.filter((line) => {
    if (headerLayer1) {
      if (line.page < headerLayer1.headerPage) return false;
      if (line.page === headerLayer1.headerPage && line.y >= headerLayer1.headerY - 4) return false;
    }
    const matchedHeaderDays = CLASSIC_DAY_LABELS.filter((d) =>
      matchesArabicKeyword(line.text, [d.keyword]),
    ).length;
    if (matchedHeaderDays >= 3) return false;
    return true;
  });

  const rowCandidates: ClassicRowCandidate[] = [];
  const continuationLinesByRowIndex = new Map<number, VisualLine[]>();

  for (const line of candidateDataLines) {
    const cand = extractClassicRowCandidate(line);
    if (cand) {
      rowCandidates.push(cand);
    } else if (
      rowCandidates.length > 0 &&
      hasArabicChars(line.text) &&
      line.text.length <= 80 &&
      !matchesArabicKeyword(line.text, ["ساعات التسجيل", "الرقم الجامعي", "المبني", "الغرفة"])
    ) {
      const prevIdx = rowCandidates.length - 1;
      const list = continuationLinesByRowIndex.get(prevIdx) ?? [];
      list.push(line);
      continuationLinesByRowIndex.set(prevIdx, list);
    }
  }

  // Determine table direction automatically from median x(courseCode) vs median x(times)
  const codeXs = rowCandidates
    .map((r) => (r.codeItem ? itemCenterX(r.codeItem) : null))
    .filter((v): v is number => v !== null);
  const timeXs = rowCandidates.flatMap((r) => r.timeItems.map((t) => itemCenterX(t.item)));
  const medianCodeX = median(codeXs);
  const medianTimeX = median(timeXs);

  const isRtl =
    medianCodeX !== null && medianTimeX !== null
      ? medianCodeX > medianTimeX
      : headerLayer1
        ? (() => {
            const sat = headerLayer1.dayColumns.find((d) => d.day === "SATURDAY");
            const fri = headerLayer1.dayColumns.find((d) => d.day === "FRIDAY");
            return sat && fri ? sat.centerX > fri.centerX : true;
          })()
        : true;

  // Locate credits & time boundary items across all rows for Layer 2 geometric reconstruction
  const creditsXs: number[] = [];
  const creditsEdgesTowardDays: number[] = [];
  const timeEdgesTowardDays: number[] = [];

  for (const row of rowCandidates) {
    const rowCodeX = row.codeItem ? itemCenterX(row.codeItem) : medianCodeX;
    const rowTimeCenters = row.timeItems.map((t) => itemCenterX(t.item));
    const rowTimeEdgeTowardCode =
      row.timeItems.length > 0
        ? isRtl
          ? Math.max(...row.timeItems.map((t) => t.item.x + Math.max(0, t.item.width)))
          : Math.min(...row.timeItems.map((t) => t.item.x))
        : null;

    if (rowTimeEdgeTowardCode !== null) {
      timeEdgesTowardDays.push(rowTimeEdgeTowardCode);
    }

    // Identify CRN, Section, and Credits tokens on this row by relative X
    for (const item of row.line.items) {
      const clean = normalizeArabicDigits(item.str).trim();
      if (!clean) continue;
      if (item === row.codeItem || item === row.typeItem) continue;
      if (row.timeItems.some((t) => t.item === item)) continue;

      const cx = itemCenterX(item);

      // CRN: 4–6 digits on the side of courseCode opposite from times
      if (!row.crnItem && /^\d{4,6}$/.test(clean) && !isLikelyCalendarYear(clean)) {
        const onCrnSide =
          rowCodeX === null ||
          (isRtl ? cx >= rowCodeX - 5 : cx <= rowCodeX + 5);
        if (onCrnSide) {
          row.crnItem = item;
          continue;
        }
      }

      // Section: 2–3 digits near courseCode (on the times side of courseCode)
      if (!row.sectionItem && /^\d{2,3}$/.test(clean) && rowCodeX !== null) {
        const towardTimes = isRtl ? cx < rowCodeX : cx > rowCodeX;
        const nearCode = Math.abs(cx - rowCodeX) <= 95;
        if (towardTimes && nearCode) {
          row.sectionItem = item;
          continue;
        }
      }

      // Credits: single digit 0..6 (or decimal 0.0..6.0) strictly between courseCode and times
      if (/^[0-6](?:\.\d)?$/.test(clean) && rowCodeX !== null && rowTimeCenters.length > 0) {
        const timeBoundary = isRtl
          ? Math.max(...rowTimeCenters)
          : Math.min(...rowTimeCenters);
        const betweenCodeAndTime = isRtl
          ? cx < rowCodeX - 20 && cx > timeBoundary + 20
          : cx > rowCodeX + 20 && cx < timeBoundary - 20;
        if (betweenCodeAndTime) {
          // Prefer the credit token closest to courseName/code side (before weekday zone)
          const existingCred = row.creditsItem;
          if (
            !existingCred ||
            (isRtl ? cx > itemCenterX(existingCred) : cx < itemCenterX(existingCred))
          ) {
            row.creditsItem = item;
          }
        }
      }
    }

    if (row.creditsItem) {
      creditsXs.push(itemCenterX(row.creditsItem));
      creditsEdgesTowardDays.push(
        isRtl
          ? row.creditsItem.x
          : row.creditsItem.x + Math.max(0, row.creditsItem.width),
      );
    }
  }

  // Resolve 7-day columns: use Layer 1 if complete (7 days), otherwise Layer 2 geometric bins
  let dayColumns: ClassicDayColumn[] = [];
  let zoneMinX = 0;
  let zoneMaxX = 0;
  const otherColumns = new Map<string, number>(headerLayer1?.otherColumns ?? []);

  if (headerLayer1 && headerLayer1.dayColumns.length === 7) {
    dayColumns = headerLayer1.dayColumns;
    zoneMinX = headerLayer1.zoneMinX;
    zoneMaxX = headerLayer1.zoneMaxX;
  } else {
    const medCredEdge = median(creditsEdgesTowardDays) ?? otherColumns.get("credits") ?? null;
    const medTimeEdge = median(timeEdgesTowardDays);

    if (medCredEdge !== null && medTimeEdge !== null) {
      const rawMin = Math.min(medCredEdge, medTimeEdge);
      const rawMax = Math.max(medCredEdge, medTimeEdge);
      const span = rawMax - rawMin;
      if (span >= 35) {
        // Trim a small 4pt padding from credits/time edges to form the clean 7-day band
        const pad = Math.min(6, span * 0.04);
        zoneMinX = rawMin + pad;
        zoneMaxX = rawMax - pad;
        dayColumns = buildEqualWeekdayBins(zoneMinX, zoneMaxX, isRtl);
      }
    }

    // If Layer 2 geometric band couldn't be formed, fall back to partial Layer 1 if available
    if (dayColumns.length === 0 && headerLayer1 && headerLayer1.dayColumns.length >= 4) {
      dayColumns = headerLayer1.dayColumns;
      zoneMinX = headerLayer1.zoneMinX;
      zoneMaxX = headerLayer1.zoneMaxX;
    }
  }

  // If neither header nor any course row was detected, report UNSUPPORTED_OR_SCANNED_PDF
  if (rowCandidates.length === 0 && dayColumns.length === 0) {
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
        {
          code: "UNSUPPORTED_OR_SCANNED_PDF",
          detail: "Could not locate Classic schedule weekday columns or course rows",
        },
      ],
    };
  }

  // Assign each graphic checkmark (painted image / small vector path from getOperatorList)
  // falling inside [zoneMinX, zoneMaxX] to its single closest course row within ±8pt vertically.
  const graphicDaysByRowIdx = new Map<number, Set<ScheduleDayOfWeek>>();
  if (dayColumns.length > 0 && graphicMarks.length > 0 && rowCandidates.length > 0) {
    for (const mark of graphicMarks) {
      if (mark.cx < zoneMinX || mark.cx > zoneMaxX) continue;
      let bestRowIdx = -1;
      let bestDistY = 8.0001;
      for (let i = 0; i < rowCandidates.length; i++) {
        const cand = rowCandidates[i];
        if (cand.line.page !== mark.page) continue;
        const dy = Math.abs(mark.cy - cand.line.y);
        if (dy < bestDistY) {
          bestDistY = dy;
          bestRowIdx = i;
        }
      }
      if (bestRowIdx >= 0) {
        const day = nearestDayColumn(mark.cx, dayColumns);
        const set = graphicDaysByRowIdx.get(bestRowIdx) ?? new Set<ScheduleDayOfWeek>();
        set.add(day);
        graphicDaysByRowIdx.set(bestRowIdx, set);
      }
    }
  }

  const entries: ParsedScheduleEntry[] = [];
  let rowCounter = 0;

  rowCandidates.forEach((cand, rowIdx) => {
    const { line, courseCode, timeItems, typeItem, crnItem, sectionItem, creditsItem } = cand;
    const cleanLine = normalizeArabicDigits(line.text);

    // Start & end time (24h direct)
    let startMinute: number | null = null;
    let endMinute: number | null = null;
    if (timeItems.length >= 2) {
      const mins = timeItems.map((t) => t.minute);
      const minM = Math.min(...mins);
      const maxM = Math.max(...mins);
      if (maxM > minM) {
        startMinute = minM;
        endMinute = maxM;
      }
    }

    // Font-agnostic checkmark detection:
    // 1. Any non-whitespace text token inside [zoneMinX, zoneMaxX] (excluding known meta tokens).
    // 2. Any graphic checkmark image/path matched to this row from `page.getOperatorList()`.
    const matchedDaysSet = new Set<ScheduleDayOfWeek>(graphicDaysByRowIdx.get(rowIdx) ?? []);
    const nonDayItems: PdfTextItem[] = [];

    for (const item of line.items) {
      const trimmed = item.str.replace(BIDI_INVISIBLE_RE, "").trim();
      if (!trimmed) continue;

      const isKnownMetaToken =
        item === cand.codeItem ||
        item === typeItem ||
        item === crnItem ||
        item === sectionItem ||
        item === creditsItem ||
        timeItems.some((t) => t.item === item);

      const cx = itemCenterX(item);
      if (
        !isKnownMetaToken &&
        dayColumns.length > 0 &&
        cx >= zoneMinX &&
        cx <= zoneMaxX &&
        !CLASSIC_TIME_RE.test(normalizeArabicDigits(trimmed))
      ) {
        matchedDaysSet.add(nearestDayColumn(cx, dayColumns));
        continue;
      }
      nonDayItems.push(item);
    }

    const findItemNearHeader = (colKey: string, maxDist = 45): PdfTextItem | null => {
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

    // CRN
    const crnFromHeader = findItemNearHeader("crn", 45);
    const crnCand =
      crnItem?.str ??
      crnFromHeader?.str ??
      /\b(\d{4,6})\b/.exec(cleanLine)?.[1] ??
      null;
    const crnClean = crnCand ? normalizeArabicDigits(crnCand).trim() : null;
    const crn = crnClean && /^\d{4,6}$/.test(crnClean) && !isLikelyCalendarYear(crnClean) ? crnClean : null;

    // Credits
    const credHeaderItem = findItemNearHeader("credits", 35);
    const credSource = creditsItem ?? credHeaderItem;
    let creditHours: number | null = null;
    if (credSource) {
      const n = extractNumber(credSource.str);
      if (n !== null && n <= 12) creditHours = n;
    }

    // Building & Room: two tokens between times and sessionType (or via Layer 1 header X)
    let building: string | null = null;
    let room: string | null = null;

    const bldHeaderItem = findItemNearHeader("building", 45);
    const roomHeaderItem = findItemNearHeader("room", 35);
    if (bldHeaderItem) building = bldHeaderItem.str.trim().slice(0, 80);
    if (roomHeaderItem) room = roomHeaderItem.str.trim().slice(0, 40);

    if ((!building || !room) && timeItems.length > 0) {
      const outerTimeX = isRtl
        ? Math.min(...timeItems.map((t) => itemCenterX(t.item)))
        : Math.max(...timeItems.map((t) => itemCenterX(t.item)));
      const typeX = typeItem ? itemCenterX(typeItem) : null;

      const locCandidates = nonDayItems
        .filter((item) => {
          if (
            item === cand.codeItem ||
            item === crnItem ||
            item === sectionItem ||
            item === creditsItem ||
            item === typeItem
          ) {
            return false;
          }
          if (timeItems.some((t) => t.item === item)) return false;
          const cx = itemCenterX(item);
          if (isRtl) {
            if (cx >= outerTimeX - 2) return false;
            if (typeX !== null && cx <= typeX + 2) return false;
          } else {
            if (cx <= outerTimeX + 2) return false;
            if (typeX !== null && cx >= typeX - 2) return false;
          }
          return true;
        })
        .sort((a, b) => (isRtl ? itemCenterX(b) - itemCenterX(a) : itemCenterX(a) - itemCenterX(b)));

      if (!building && locCandidates[0]) {
        building = locCandidates[0].str.trim().slice(0, 80);
      }
      if (!room && locCandidates[1]) {
        room = locCandidates[1].str.trim().slice(0, 40);
      }
    }

    if (!building) {
      const bMatch = /\b([A-Z]{2,6}-[A-Z0-9]{1,4})\b/.exec(cleanLine);
      if (bMatch && normalizeCourseCode(bMatch[1]) !== courseCode) {
        building = bMatch[1];
      }
    }

    // Section
    const secHeaderItem = findItemNearHeader("section", 35);
    const secSource = sectionItem ?? secHeaderItem;
    let section: string | null = null;
    if (secSource) {
      const s = normalizeArabicDigits(secSource.str).trim();
      if (/^\d{1,4}$/.test(s)) section = s;
    }
    if (!section) {
      const secCandidates = [...cleanLine.matchAll(/\b(\d{2,3})\b/g)]
        .map((m) => m[1])
        .filter((v) => v !== crn && v !== room);
      section = secCandidates[0] ?? null;
    }

    // Session Type
    const typeHeaderItem = findItemNearHeader("type", 50);
    const sessionType = parseSessionTypeFromText(
      typeItem?.str ?? typeHeaderItem?.str ?? cleanLine,
      creditHours,
    );

    // Course Name: tokens between section/code and credits (or Arabic tokens outside day zone)
    const leftBound =
      creditsItem && (sectionItem || cand.codeItem)
        ? Math.min(itemCenterX(creditsItem), itemCenterX((sectionItem ?? cand.codeItem)!))
        : null;
    const rightBound =
      creditsItem && (sectionItem || cand.codeItem)
        ? Math.max(itemCenterX(creditsItem), itemCenterX((sectionItem ?? cand.codeItem)!))
        : null;

    let nameItems = nonDayItems.filter((item) => {
      if (
        item === cand.codeItem ||
        item === crnItem ||
        item === sectionItem ||
        item === creditsItem ||
        item === typeItem ||
        item === bldHeaderItem ||
        item === roomHeaderItem ||
        timeItems.some((t) => t.item === item)
      ) {
        return false;
      }
      if (leftBound !== null && rightBound !== null) {
        const cx = itemCenterX(item);
        return cx > leftBound + 2 && cx < rightBound - 2;
      }
      const s = item.str.trim();
      if (!hasArabicChars(s)) return false;
      return !matchesArabicKeyword(s, ["محاضرة", "معمل", "مختبر", "نظري", "عملي"]);
    });

    if (nameItems.length === 0) {
      nameItems = nonDayItems.filter((item) => {
        const s = item.str.trim();
        if (!hasArabicChars(s)) return false;
        return !matchesArabicKeyword(s, ["محاضرة", "معمل", "مختبر", "نظري", "عملي"]);
      });
    }

    const contLines = continuationLinesByRowIndex.get(rowIdx) ?? [];
    const baseName = joinVisualLineItems(nameItems);
    const contText = contLines.map((l) => l.text).join(" ").trim();
    const courseName =
      [baseName, contText].filter(Boolean).join(" ").trim() ||
      courseCode ||
      (crn ? `CRN ${crn}` : "Untitled Course");

    // Preserve row even when no day checkmark was readable (needsReview = true, ROW_MISSING_DAY)
    const days: Array<ScheduleDayOfWeek | null> =
      matchedDaysSet.size > 0 ? [...matchedDaysSet] : [null];
    const missingLocation = !building?.trim() && !room?.trim();

    for (const dayOfWeek of days) {
      const reviewReasons: string[] = [];
      if (!dayOfWeek) reviewReasons.push("ROW_MISSING_DAY");
      if (startMinute === null || endMinute === null || endMinute <= startMinute) {
        reviewReasons.push("ROW_MISSING_TIME");
      }
      const blockingNeedsReview = reviewReasons.length > 0;
      if (missingLocation) {
        reviewReasons.push("ROW_MISSING_LOCATION");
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
        isOnline: isOnlineScheduleEntry({ campus: null, building, room }),
        instructor: null,
        needsReview: blockingNeedsReview,
        reviewReasons,
      });
    }
  });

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

  const missingLocationCount = params.entries.filter(
    (e) => !e.campus?.trim() && !e.building?.trim() && !e.room?.trim(),
  ).length;
  if (missingLocationCount > 0) {
    warnings.push({
      code: "ROW_MISSING_LOCATION",
      detail: `${missingLocationCount} session(s) have no room/building — mark as Online if remote`,
    });
  }

  const validEntries = params.entries.filter(
    (
      e,
    ): e is ParsedScheduleEntry & {
      dayOfWeek: ScheduleDayOfWeek;
      startMinute: number;
      endMinute: number;
    } =>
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

// ─── PDF Operator-List CTM Graphic Mark Extractor ───────────────────────────

type AffineMatrix = [number, number, number, number, number, number];

function multiplyAffine(m1: AffineMatrix, m2: AffineMatrix): AffineMatrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

interface PdfOpsConstants {
  save: number;
  restore: number;
  transform: number;
  paintImageXObject: number;
  paintInlineImageXObject: number;
  paintImageMaskXObject: number;
  constructPath: number;
  rectangle: number;
}

/**
 * Lightweight CTM (Current Transformation Matrix) walker over `page.getOperatorList()`
 * to locate small icon-sized image XObjects or non-rectangle vector checkmark paths (3..28pt).
 */
async function extractPageGraphicMarks(
  page: {
    getOperatorList: () => Promise<{ fnArray: number[]; argsArray: unknown[] }>;
  },
  pageNum: number,
  ops: PdfOpsConstants,
): Promise<PdfGraphicMark[]> {
  const marks: PdfGraphicMark[] = [];
  try {
    const opList = await page.getOperatorList();
    let ctm: AffineMatrix = [1, 0, 0, 1, 0, 0];
    const stack: AffineMatrix[] = [];

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === ops.save) {
        stack.push([...ctm]);
      } else if (fn === ops.restore) {
        ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
      } else if (fn === ops.transform && Array.isArray(args) && args.length >= 6) {
        const nextM: AffineMatrix = [
          Number(args[0]),
          Number(args[1]),
          Number(args[2]),
          Number(args[3]),
          Number(args[4]),
          Number(args[5]),
        ];
        if (nextM.every((n) => Number.isFinite(n))) {
          ctm = multiplyAffine(ctm, nextM);
        }
      } else if (
        fn === ops.paintImageXObject ||
        fn === ops.paintInlineImageXObject ||
        fn === ops.paintImageMaskXObject
      ) {
        const width = Math.hypot(ctm[0], ctm[1]);
        const height = Math.hypot(ctm[2], ctm[3]);
        if (width >= 3 && width <= 28 && height >= 3 && height <= 28) {
          const cx = ctm[4] + (ctm[0] + ctm[2]) / 2;
          const cy = ctm[5] + (ctm[1] + ctm[3]) / 2;
          if (Number.isFinite(cx) && Number.isFinite(cy)) {
            marks.push({ page: pageNum, cx, cy, width, height });
          }
        }
      } else if (fn === ops.constructPath && Array.isArray(args) && args.length >= 2) {
        const pathOps = Array.isArray(args[0]) ? (args[0] as number[]) : null;
        const coords = Array.isArray(args[1]) ? (args[1] as number[]) : null;
        // Skip pure single-rectangle cell borders; inspect non-rectangle icon/checkmark vector paths
        if (
          pathOps &&
          coords &&
          coords.length >= 4 &&
          pathOps.some((op) => op !== ops.rectangle)
        ) {
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (let j = 0; j + 1 < coords.length; j += 2) {
            const rx = Number(coords[j]);
            const ry = Number(coords[j + 1]);
            if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;
            const px = ctm[0] * rx + ctm[2] * ry + ctm[4];
            const py = ctm[1] * rx + ctm[3] * ry + ctm[5];
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
          const width = maxX - minX;
          const height = maxY - minY;
          if (width >= 3 && width <= 28 && height >= 3 && height <= 28) {
            marks.push({
              page: pageNum,
              cx: (minX + maxX) / 2,
              cy: (minY + maxY) / 2,
              width,
              height,
            });
          }
        }
      }
    }
  } catch {
    // Non-fatal: graphic mark fallback is best-effort
  }
  return marks;
}

// ─── Main Entry Points ───────────────────────────────────────────────────────

/** Pure parser accepting pre-extracted PDF text items and optional graphic marks (used in unit tests). */
export function parseUohScheduleItems(
  items: readonly PdfTextItem[],
  pageCount: number,
  initialWarnings: SchedulePdfWarning[] = [],
  graphicMarks: readonly PdfGraphicMark[] = [],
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
  return parseClassicGridPdf(items, pageCount, initialWarnings, graphicMarks);
}

/**
 * Parses an uploaded University of Ha'il schedule PDF buffer (Banner 9 SSB Detail or
 * Banner Classic Grid) using coordinate-aware text extraction and operator-list checkmark
 * detection via `unpdf`.
 * Never throws on unsupported/scanned PDFs — returns `UNSUPPORTED_OR_SCANNED_PDF` warning instead.
 */
export async function parseUohSchedulePdf(
  input: Buffer | Uint8Array,
): Promise<ParseSchedulePdfResult> {
  const data = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input);
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    pdf = await getDocumentProxy(data);
    const pdfjs = await getResolvedPDFJS();
    const opsConstants: PdfOpsConstants = {
      save: pdfjs.OPS.save,
      restore: pdfjs.OPS.restore,
      transform: pdfjs.OPS.transform,
      paintImageXObject: pdfjs.OPS.paintImageXObject,
      paintInlineImageXObject: pdfjs.OPS.paintInlineImageXObject,
      paintImageMaskXObject: pdfjs.OPS.paintImageMaskXObject,
      constructPath: pdfjs.OPS.constructPath,
      rectangle: pdfjs.OPS.rectangle,
    };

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
    const graphicMarks: PdfGraphicMark[] = [];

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

      const pageMarks = await extractPageGraphicMarks(page, pageNum, opsConstants);
      graphicMarks.push(...pageMarks);
    }

    return parseUohScheduleItems(items, pageCount, initialWarnings, graphicMarks);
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
