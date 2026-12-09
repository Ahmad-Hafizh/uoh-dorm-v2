import {
  buildCalendarDedupKey,
  stripKashidaAndDiacritics,
  type AcademicCalendarCategoryValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";

export const UOH_CALENDAR_DEFAULT_URL = "https://www.uoh.edu.sa/Ar/Pages/AcademicCalender.aspx";
const UOH_FETCH_TIMEOUT_MS = 10_000;

export interface ParsedUohCalendarRow {
  rowNumber: number;
  academicYear: string;
  dedupKey: string;
  category: AcademicCalendarCategoryValue;
  titleEn: string;
  titleAr: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  resumeDate: string | null;
  hijriLabel: string | null;
  suggestedTransportAction: CalendarTransportActionValue;
  isNonAcademicNoise: boolean;
  selectedByDefault: boolean;
}

export interface ParseUohCalendarHtmlResult {
  academicYear: string;
  rows: ParsedUohCalendarRow[];
  summary: {
    totalParsed: number;
    academicCount: number;
    noiseCount: number;
  };
}

export type FetchUohCalendarPreviewResult =
  | {
      ok: true;
      sourceUrl: string;
      academicYear: string;
      rows: ParsedUohCalendarRow[];
      summary: {
        totalParsed: number;
        academicCount: number;
        noiseCount: number;
      };
    }
  | {
      ok: false;
      sourceUrl: string;
      error: string;
    };

/**
 * SSRF Guard: strictly permits only `https://` URLs targeting `uoh.edu.sa` or its subdomains.
 */
export function isAllowedUohUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return host === "uoh.edu.sa" || host.endsWith(".uoh.edu.sa");
  } catch {
    return false;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    });
}

function normalizeArabicDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function cleanCellText(htmlFragment: string): string {
  const withoutTags = htmlFragment
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const decoded = decodeHtmlEntities(withoutTags);
  return stripKashidaAndDiacritics(normalizeArabicDigits(decoded));
}

function extractGregorianDates(text: string): string[] {
  const found: string[] = [];
  const regex = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    let year: number;
    let month: number;
    let day: number;
    if (match[1]) {
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3]);
    } else {
      day = Number(match[4]);
      month = Number(match[5]);
      year = Number(match[6]);
    }
    // Gregorian academic years are >= 2000 (Hijri years are ~1400-1500)
    if (year < 2000 || year > 2100) continue;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() + 1 === month &&
      dt.getUTCDate() === day
    ) {
      const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (!found.includes(iso)) {
        found.push(iso);
      }
    }
  }
  return found;
}

function extractHijriInfo(text: string): { label: string | null; year: string | null } {
  const ymd = /\b(14\d{2}|15\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
  if (ymd) {
    return {
      label: `${ymd[1]}/${ymd[2].padStart(2, "0")}/${ymd[3].padStart(2, "0")} هـ`,
      year: ymd[1],
    };
  }
  const dmy = /\b(\d{1,2})[-/.](\d{1,2})[-/.](14\d{2}|15\d{2})\b/.exec(text);
  if (dmy) {
    return {
      label: `${dmy[3]}/${dmy[2].padStart(2, "0")}/${dmy[1].padStart(2, "0")} هـ`,
      year: dmy[3],
    };
  }
  const yearOnly = /\b(14[4-9]\d|15\d{2})\b/.exec(text);
  return { label: null, year: yearOnly ? yearOnly[1] : null };
}

// ─── Academic vs. Non-Academic Noise Classification ──────────────────────────

const OFFICIAL_HOLIDAY_RE =
  /اليوم\s*الوطني|يوم\s*التأسيس|عيد\s*الفطر|عيد\s*الأضحى|عيد\s*الاضحى|إجازة|اجازة|عطلة|الخريف/;

const EXAM_PERIOD_RE = /الاختبارات|اختبارات|الاختبار|التعارض|الإعداد\s*العام|الاعداد\s*العام/;

const DEADLINE_RE =
  /الانسحاب|الاعتذار|تأجيل|تاجيل|التحويل|التسجيل|الحذف\s*والإضافة|الحذف\s*والاضافة|رفع\s*الأعذار|آخر\s*موعد|اخر\s*موعد|إخلاء\s*الطرف|اخلاء\s*الطرف|فترة\s*تقديم|القبول|المكافآت/;

const MILESTONE_RE =
  /بداية\s*الدراسة|استئناف\s*الدراسة|بداية\s*الفصل|نهاية\s*الفصل|بداية\s*العام|نهاية\s*العام|بداية\s*الدوام|العودة\s*للدراسة|نهاية\s*الدراسة/;

const NON_ACADEMIC_NOISE_RE =
  /العالمي|الأوزون|الاوزون|النمر\s*العربي|الصيدلة|الصيدلي|التمور|البيئة|الصحة\s*العالمية|التطوع|المعلم|الدفاع\s*المدني|التوحد|الطفل|المرأة|السكري|القلب|المرور|المياه|الشجرة|الكتاب|اللغة\s*العربية|الابتسامة|المسنين|ذوي\s*الإعاقة|الإسعاف|التراث|السياحة|الغذاء|الفضاء|الأسرة|الشباب|مكافحة|التوعية|اليوم\s*الدولي|اليوم\s*الخليجي/;

const LONG_BREAK_RE =
  /الخريف|عيد\s*الفطر|عيد\s*الأضحى|عيد\s*الاضحى|منتصف\s*الفصل|نهاية\s*الفصل|إجازة\s*الصيف|اجازة\s*الصيف/;

const RESUME_RE = /بداية\s*الدراسة|استئناف\s*الدراسة|العودة\s*للدراسة|بداية\s*الفصل/;

function translateCommonArabicTitleToEn(titleAr: string): string {
  const rules: Array<[RegExp, string]> = [
    [/اليوم\s*الوطني/, "Saudi National Day Holiday"],
    [/يوم\s*التأسيس/, "Saudi Founding Day Holiday"],
    [/إجازة\s*الخريف|اجازة\s*الخريف/, "Autumn Break"],
    [/عيد\s*الفطر/, "Eid Al-Fitr Holiday"],
    [/عيد\s*الأضحى|عيد\s*الاضحى/, "Eid Al-Adha Holiday"],
    [/إجازة\s*نهاية\s*أسبوع\s*مطولة|اجازة\s*نهاية\s*اسبوع\s*مطولة/, "Extended Weekend Holiday"],
    [/الاختبارات\s*النهائية/, "Final Examinations Period"],
    [/اختبارات\s*الإعداد\s*العام|اختبارات\s*الاعداد\s*العام/, "General Preparation Exams"],
    [/التعارض/, "Conflict (Ta'arudh) Examinations"],
    [/الانسحاب/, "Course Withdrawal Period"],
    [/الاعتذار/, "Semester Apology (I'tidzar) Period"],
    [/تأجيل|تاجيل/, "Semester Deferral (Ta'jil) Period"],
    [/التحويل\s*الداخلي/, "Internal Transfer Period"],
    [/التحويل\s*الخارجي/, "External Transfer Period"],
    [/التحويل/, "Academic Transfer Period"],
    [/الحذف\s*والإضافة|الحذف\s*والاضافة/, "Add & Drop Period"],
    [/بداية\s*الدراسة/, "Classes Begin"],
    [/استئناف\s*الدراسة|العودة\s*للدراسة/, "Classes Resume"],
    [/نهاية\s*الفصل/, "End of Semester"],
  ];

  for (const [pattern, en] of rules) {
    if (pattern.test(titleAr)) return en;
  }
  // Fallback to cleaned Arabic title so titleEn is never empty and remains informative
  return titleAr;
}

function classifyUohEvent(
  titleAr: string,
  startDate: string,
  endDate: string,
): {
  category: AcademicCalendarCategoryValue;
  suggestedTransportAction: CalendarTransportActionValue;
  isNonAcademicNoise: boolean;
  selectedByDefault: boolean;
} {
  const isOfficialHoliday = OFFICIAL_HOLIDAY_RE.test(titleAr);
  const isExam = EXAM_PERIOD_RE.test(titleAr);
  const isDeadline = DEADLINE_RE.test(titleAr);
  const isMilestone = MILESTONE_RE.test(titleAr);
  const isAcademicMatch = isOfficialHoliday || isExam || isDeadline || isMilestone;

  if (!isAcademicMatch && NON_ACADEMIC_NOISE_RE.test(titleAr)) {
    return {
      category: "MILESTONE",
      suggestedTransportAction: "NONE",
      isNonAcademicNoise: true,
      selectedByDefault: false,
    };
  }

  if (isOfficialHoliday) {
    const spanDays = Math.round(
      (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000,
    );
    const isLongBreak = LONG_BREAK_RE.test(titleAr) || spanDays >= 4;
    return {
      category: "HOLIDAY",
      suggestedTransportAction: isLongBreak ? "ENABLE_BREAK_MODE" : "SUSPEND_DAY",
      isNonAcademicNoise: false,
      selectedByDefault: true,
    };
  }

  if (isExam) {
    return {
      category: "EXAM_PERIOD",
      suggestedTransportAction: "ENABLE_EXAM_MODE",
      isNonAcademicNoise: false,
      selectedByDefault: true,
    };
  }

  if (isDeadline) {
    return {
      category: "DEADLINE",
      suggestedTransportAction: "NONE",
      isNonAcademicNoise: false,
      selectedByDefault: true,
    };
  }

  if (isMilestone) {
    return {
      category: "MILESTONE",
      suggestedTransportAction: RESUME_RE.test(titleAr) ? "RESUME_REGULAR" : "NONE",
      isNonAcademicNoise: false,
      selectedByDefault: true,
    };
  }

  // Unrecognized non-noise row defaults to MILESTONE, unselected for cautious admin review
  return {
    category: "MILESTONE",
    suggestedTransportAction: "NONE",
    isNonAcademicNoise: false,
    selectedByDefault: false,
  };
}

/**
 * Pure HTML parser for UoH's `AcademicCalender.aspx` page.
 * Strips Arabic kashida (`\u0640`), decodes HTML entities, extracts Gregorian & Hijri dates,
 * classifies academic events vs. non-academic awareness days, and generates deterministic dedup keys.
 */
export function parseUohCalendarHtml(
  html: string,
  defaultAcademicYear?: string,
): ParseUohCalendarHtmlResult {
  // Attempt to infer academic year from page title/headings if not explicitly supplied
  const pageTextForYear = cleanCellText(html.slice(0, 8000));
  const inferredPageYear =
    defaultAcademicYear?.trim() ||
    /\b(14[4-9]\d)\b/.exec(pageTextForYear)?.[1] ||
    "1448";

  const rows: ParsedUohCalendarRow[] = [];
  const seenKeys = new Set<string>();
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const cellRegex = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;

  let trMatch: RegExpExecArray | null;
  let rowIndex = 0;

  while ((trMatch = trRegex.exec(html)) !== null) {
    const trContent = trMatch[1];
    const cells: string[] = [];
    let cellMatch: RegExpExecArray | null;
    cellRegex.lastIndex = 0;
    while ((cellMatch = cellRegex.exec(trContent)) !== null) {
      const cleaned = cleanCellText(cellMatch[1]);
      if (cleaned) cells.push(cleaned);
    }

    if (cells.length < 2) continue;

    // Collect Gregorian dates and Hijri info across cells in this row
    const gregorianDates: string[] = [];
    let hijriLabel: string | null = null;
    let rowAcademicYear = inferredPageYear;
    const textCandidates: string[] = [];

    for (const cell of cells) {
      const gDates = extractGregorianDates(cell);
      for (const d of gDates) {
        if (!gregorianDates.includes(d)) gregorianDates.push(d);
      }

      const hInfo = extractHijriInfo(cell);
      if (hInfo.label && !hijriLabel) hijriLabel = hInfo.label;
      if (hInfo.year && !defaultAcademicYear) rowAcademicYear = hInfo.year;

      // A title cell has Arabic/Latin letters and is not purely a date or weekday name
      const withoutDates = cell
        .replace(/\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/g, "")
        .replace(/\b(الأحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)\b/g, "")
        .replace(/[هـم]/g, "")
        .trim();

      if (withoutDates.length >= 4 && /[\p{L}]/u.test(withoutDates)) {
        textCandidates.push(cell);
      }
    }

    if (gregorianDates.length === 0 || textCandidates.length === 0) continue;

    // Pick the longest descriptive cell as the Arabic event title
    const titleAr = textCandidates.sort((a, b) => b.length - a.length)[0].slice(0, 200);

    // Skip table header rows
    if (/^(الحدث|المناسبة|البيان|التاريخ|اليوم)$/.test(titleAr)) continue;

    gregorianDates.sort();
    const startDate = gregorianDates[0];
    const endDate = gregorianDates[gregorianDates.length - 1];

    const classification = classifyUohEvent(titleAr, startDate, endDate);
    const titleEn = translateCommonArabicTitleToEn(titleAr);
    const dedupKey = buildCalendarDedupKey({
      startDate,
      category: classification.category,
      titleEn,
      titleAr,
    });

    const compositeKey = `${rowAcademicYear}|${dedupKey}`;
    if (seenKeys.has(compositeKey)) continue;
    seenKeys.add(compositeKey);

    rowIndex++;
    rows.push({
      rowNumber: rowIndex,
      academicYear: rowAcademicYear,
      dedupKey,
      category: classification.category,
      titleEn,
      titleAr,
      startDate,
      endDate,
      resumeDate: null,
      hijriLabel,
      suggestedTransportAction: classification.suggestedTransportAction,
      isNonAcademicNoise: classification.isNonAcademicNoise,
      selectedByDefault: classification.selectedByDefault,
    });
  }

  const noiseCount = rows.filter((r) => r.isNonAcademicNoise).length;
  const academicCount = rows.length - noiseCount;

  return {
    academicYear: inferredPageYear,
    rows,
    summary: {
      totalParsed: rows.length,
      academicCount,
      noiseCount,
    },
  };
}

/**
 * Fetches and parses the official University of Ha'il Academic Calendar page server-side.
 * Enforces `uoh.edu.sa` domain whitelist (anti-SSRF) and 10s AbortController timeout.
 */
export async function fetchUohCalendarPreview(
  url?: string,
  defaultAcademicYear?: string,
): Promise<FetchUohCalendarPreviewResult> {
  const sourceUrl = url?.trim() || UOH_CALENDAR_DEFAULT_URL;
  if (!isAllowedUohUrl(sourceUrl)) {
    return {
      ok: false,
      sourceUrl,
      error: "Only official https://uoh.edu.sa URLs are permitted for calendar fetching.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UOH_FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(sourceUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "UoH-Dorm-Portal/2.0 (AcademicCalendarSync)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "ar-SA,ar;q=0.9,en;q=0.8",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        sourceUrl,
        error: `UoH calendar page returned HTTP ${res.status}. Please try again later or upload an Excel/CSV file instead.`,
      };
    }

    const html = await res.text();
    const parsed = parseUohCalendarHtml(html, defaultAcademicYear);

    if (parsed.rows.length === 0) {
      return {
        ok: false,
        sourceUrl,
        error:
          "No calendar rows could be parsed from the UoH webpage (the page structure may have changed). You can upload an Excel/CSV file instead.",
      };
    }

    return {
      ok: true,
      sourceUrl,
      academicYear: parsed.academicYear,
      rows: parsed.rows,
      summary: parsed.summary,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      sourceUrl,
      error: isAbort
        ? "Timed out after 10 seconds while contacting uoh.edu.sa. Please retry or use Excel/CSV import."
        : "Unable to reach uoh.edu.sa right now. Please check connectivity or upload an Excel/CSV file instead.",
    };
  } finally {
    clearTimeout(timer);
  }
}
