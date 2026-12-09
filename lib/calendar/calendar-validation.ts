import { z } from "zod";
import { isoCalendarDateSchema } from "@/lib/schedule/validation";

export const ACADEMIC_CALENDAR_CATEGORIES = [
  "HOLIDAY",
  "DEADLINE",
  "EXAM_PERIOD",
  "MILESTONE",
  "DORM_EVENT",
] as const;

export const CALENDAR_TRANSPORT_ACTIONS = [
  "NONE",
  "SUSPEND_DAY",
  "ENABLE_EXAM_MODE",
  "ENABLE_BREAK_MODE",
  "RESUME_REGULAR",
] as const;

export type AcademicCalendarCategoryValue = (typeof ACADEMIC_CALENDAR_CATEGORIES)[number];
export type CalendarTransportActionValue = (typeof CALENDAR_TRANSPORT_ACTIONS)[number];

export type CalendarEventStatusValue = "ACTIVE" | "UPCOMING" | "PAST";

// ─── Helpers: Sanitization, Safe URL & Deterministic Dedup Key ───────────────

function optionalTrimmedString(maxLength: number) {
  return z
    .union([z.null(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      const trimmed = v.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((v) => v === undefined || v === null || v.length <= maxLength, {
      message: `must be at most ${maxLength} characters`,
    });
}

const optionalNullableUuid = z
  .union([
    z.null(),
    z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (v.length === 0) return null;
        if (!z.string().uuid().safeParse(v).success) {
          ctx.addIssue({ code: "custom", message: "must be a valid UUID" });
          return z.NEVER;
        }
        return v;
      }),
  ])
  .optional();

const optionalNullableIsoDate = z
  .union([
    z.null(),
    z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (v.length === 0) return null;
        const parsed = isoCalendarDateSchema.safeParse(v);
        if (!parsed.success) {
          ctx.addIssue({
            code: "custom",
            message: "must be a valid calendar date in YYYY-MM-DD format",
          });
          return z.NEVER;
        }
        return parsed.data;
      }),
  ])
  .optional();

/**
 * Strips Arabic kashida (`\u0640`), Arabic diacritics (tashkeel), and collapses whitespace.
 */
export function stripKashidaAndDiacritics(text: string): string {
  return text
    .replace(/\u0640+/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Builds a deterministic, max-120-character deduplication key for an AcademicCalendarEvent
 * within an `academicYear`. Safe for repeated Excel/CSV imports and UoH web fetches.
 */
export function buildCalendarDedupKey(input: {
  startDate: string;
  category: AcademicCalendarCategoryValue;
  titleEn?: string | null;
  titleAr?: string | null;
}): string {
  const datePart = input.startDate.trim().slice(0, 10);
  const rawTitle = (input.titleEn?.trim() || input.titleAr?.trim() || "event").normalize("NFKC");
  const cleaned = stripKashidaAndDiacritics(rawTitle)
    .toLowerCase()
    // Normalize common Arabic alef/ta-marbuta/ya variants for stable matching
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    // Keep Latin/Arabic letters, digits, and whitespace; strip punctuation & symbols
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .trim()
    .replace(/\s+/g, "-");

  const prefix = `${datePart}|${input.category}|`;
  const maxSlugLen = Math.max(1, 120 - prefix.length);
  const slug = (cleaned || "event").slice(0, maxSlugLen).replace(/-+$/g, "") || "event";
  return `${prefix}${slug}`.slice(0, 120);
}

/**
 * Validates that an event action URL is safe:
 * - Allows internal relative paths starting with `/` (rejecting protocol-relative `//` and `\`)
 * - Allows valid `https://` URLs with a non-empty hostname
 * - Strictly rejects `javascript:`, `data:`, `http:`, `vbscript:`, etc.
 */
export function isSafeActionUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\u0000-\u001F\u007F\s]/.test(trimmed)) return false;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) return false;
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

const optionalSafeActionUrl = z
  .union([z.null(), z.string()])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (v === null) return null;
    const trimmed = v.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((v) => v === undefined || v === null || isSafeActionUrl(v), {
    message: "actionUrl must be an internal path starting with '/' or a valid https:// URL",
  });

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const baseCalendarEventFields = {
  academicYear: z
    .string()
    .trim()
    .min(2, "academicYear is required")
    .max(20, "academicYear must be at most 20 characters"),
  termId: optionalNullableUuid,
  category: z.enum(ACADEMIC_CALENDAR_CATEGORIES),
  titleEn: z.string().trim().min(1, "titleEn is required").max(200),
  titleAr: z.string().trim().min(1, "titleAr is required").max(200),
  descriptionEn: optionalTrimmedString(2000),
  descriptionAr: optionalTrimmedString(2000),
  location: optionalTrimmedString(200),
  startDate: isoCalendarDateSchema,
  endDate: optionalNullableIsoDate,
  resumeDate: optionalNullableIsoDate,
  hijriLabel: optionalTrimmedString(120),
  suggestedTransportAction: z.enum(CALENDAR_TRANSPORT_ACTIONS).default("NONE"),
  linkedFormId: optionalNullableUuid,
  actionUrl: optionalSafeActionUrl,
  actionLabelEn: optionalTrimmedString(120),
  actionLabelAr: optionalTrimmedString(120),
  isPublished: z.boolean().default(true),
};

export const calendarEventInputSchema = z
  .object(baseCalendarEventFields)
  .transform((data) => ({
    ...data,
    endDate: data.endDate ?? data.startDate,
  }))
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must be on or after startDate",
      });
    }
    if (data.resumeDate && data.resumeDate < data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["resumeDate"],
        message: "resumeDate must be on or after endDate",
      });
    }
  });

export const calendarEventUpdateSchema = z
  .object({
    academicYear: z.string().trim().min(2).max(20).optional(),
    termId: optionalNullableUuid,
    category: z.enum(ACADEMIC_CALENDAR_CATEGORIES).optional(),
    titleEn: z.string().trim().min(1).max(200).optional(),
    titleAr: z.string().trim().min(1).max(200).optional(),
    descriptionEn: optionalTrimmedString(2000),
    descriptionAr: optionalTrimmedString(2000),
    location: optionalTrimmedString(200),
    startDate: isoCalendarDateSchema.optional(),
    endDate: isoCalendarDateSchema.optional(),
    resumeDate: optionalNullableIsoDate,
    hijriLabel: optionalTrimmedString(120),
    suggestedTransportAction: z.enum(CALENDAR_TRANSPORT_ACTIONS).optional(),
    linkedFormId: optionalNullableUuid,
    actionUrl: optionalSafeActionUrl,
    actionLabelEn: optionalTrimmedString(120),
    actionLabelAr: optionalTrimmedString(120),
    isPublished: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must be on or after startDate",
      });
    }
    if (data.endDate && data.resumeDate && data.resumeDate < data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["resumeDate"],
        message: "resumeDate must be on or after endDate",
      });
    }
  });

export const calendarBulkImportRowSchema = z
  .object({
    ...baseCalendarEventFields,
    termName: optionalTrimmedString(120),
    dedupKey: optionalTrimmedString(120),
  })
  .transform((data) => ({
    ...data,
    endDate: data.endDate ?? data.startDate,
  }))
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must be on or after startDate",
      });
    }
    if (data.resumeDate && data.resumeDate < data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["resumeDate"],
        message: "resumeDate must be on or after endDate",
      });
    }
  });

export type CalendarEventInput = z.infer<typeof calendarEventInputSchema>;
export type CalendarEventUpdateInput = z.infer<typeof calendarEventUpdateSchema>;
export type CalendarBulkImportRowInput = z.infer<typeof calendarBulkImportRowSchema>;

// ─── Umm al-Qura Hijri Formatting & Date Diff Helpers ────────────────────────

/**
 * Formats an ISO Gregorian date (`YYYY-MM-DD`) in the official Saudi Umm al-Qura Hijri calendar
 * anchored to `Asia/Riyadh` noon to prevent midnight timezone rollovers.
 */
export function formatHijriUmmAlQura(isoDate: string, lang: "en" | "ar" = "en"): string {
  const trimmed = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const riyadhNoon = new Date(`${trimmed}T12:00:00+03:00`);
  if (Number.isNaN(riyadhNoon.getTime())) return trimmed;

  const locales =
    lang === "ar"
      ? ["ar-SA-u-ca-islamic-umalqura", "ar-SA-u-ca-islamic"]
      : ["en-US-u-ca-islamic-umalqura", "en-US-u-ca-islamic"];

  for (const locale of locales) {
    try {
      const formatted = new Intl.DateTimeFormat(locale, {
        timeZone: "Asia/Riyadh",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(riyadhNoon);
      if (formatted && formatted.trim().length > 0) {
        return formatted;
      }
    } catch {
      // Try next fallback locale
    }
  }

  return trimmed;
}

/**
 * Formats a single date or inclusive date range in Umm al-Qura Hijri format.
 */
export function formatHijriRange(
  startDate: string,
  endDate: string,
  lang: "en" | "ar" = "en",
): string {
  const startLabel = formatHijriUmmAlQura(startDate, lang);
  if (!endDate || endDate === startDate) {
    return startLabel;
  }
  const endLabel = formatHijriUmmAlQura(endDate, lang);
  return `${startLabel} – ${endLabel}`;
}

/**
 * Computes signed whole-day difference (`toIso - fromIso`) using UTC calendar arithmetic.
 */
export function diffIsoDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

/**
 * Returns the next Saudi academic day (Sunday=0 .. Thursday=4) strictly after `isoDate`,
 * skipping the Saudi weekend (Friday=5 and Saturday=6):
 * - Thu -> Sun (+3 days)
 * - Fri -> Sun (+2 days)
 * - Sat -> Sun (+1 day)
 * - Sun..Wed -> next day (+1 day)
 */
export function computeNextSaudiAcademicDay(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  while (dt.getUTCDay() === 5 || dt.getUTCDay() === 6) {
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const da = String(dt.getUTCDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
}

/**
 * Returns the effective classes-resume date for a calendar event:
 * - Manual `resumeDate` override wins when set.
 * - Otherwise, for `HOLIDAY` or `ENABLE_BREAK_MODE` events, auto-calculates the next Saudi
 *   academic day after `endDate`.
 * - For all other events with no manual `resumeDate`, returns `null`.
 */
export function getEffectiveResumeDate(event: {
  category: string;
  endDate: string;
  resumeDate?: string | null;
  suggestedTransportAction?: string;
}): string | null {
  const manual = event.resumeDate?.trim();
  if (manual) return manual;
  if (event.category === "HOLIDAY" || event.suggestedTransportAction === "ENABLE_BREAK_MODE") {
    return computeNextSaudiAcademicDay(event.endDate);
  }
  return null;
}

export interface CalendarEventStatusResult {
  status: CalendarEventStatusValue;
  daysUntilStart: number;
  daysUntilEnd: number;
  daysUntilResume: number | null;
}

/**
 * Computes an event's temporal status (`ACTIVE` | `UPCOMING` | `PAST`) and countdown metrics
 * relative to `todayRiyadhIso` (`YYYY-MM-DD`).
 */
export function getEventStatus(
  event: { startDate: string; endDate: string; resumeDate?: string | null },
  todayRiyadhIso: string,
): CalendarEventStatusResult {
  const daysUntilStart = diffIsoDays(todayRiyadhIso, event.startDate);
  const daysUntilEnd = diffIsoDays(todayRiyadhIso, event.endDate);
  const daysUntilResume = event.resumeDate
    ? diffIsoDays(todayRiyadhIso, event.resumeDate)
    : null;

  let status: CalendarEventStatusValue;
  if (todayRiyadhIso < event.startDate) {
    status = "UPCOMING";
  } else if (todayRiyadhIso > event.endDate) {
    status = "PAST";
  } else {
    status = "ACTIVE";
  }

  return {
    status,
    daysUntilStart,
    daysUntilEnd,
    daysUntilResume,
  };
}
