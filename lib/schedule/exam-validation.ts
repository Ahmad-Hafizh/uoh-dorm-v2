import { z } from "zod";
import { isoCalendarDateSchema } from "@/lib/schedule/validation";
import type {
  TransportScheduleModeValue,
  TransportTripDirectionValue,
} from "@/lib/schedule/transport-config-validation";

export const EXAM_SLOT_TYPES = ["REGULAR", "TAARUDH"] as const;
export const STUDENT_EXAM_OVERRIDE_MODES = [
  "USE_TAARUDH_MASTER",
  "CUSTOM_DATE",
  "NO_EXAM",
] as const;

export type ExamSlotTypeValue = (typeof EXAM_SLOT_TYPES)[number];
export type StudentExamOverrideModeValue = (typeof STUDENT_EXAM_OVERRIDE_MODES)[number];

export const DEFAULT_EXAM_SESSION_CUTOFF_MINUTE = 720; // 12:00 (Fatroh 1 < 12:00, Fatroh 2 >= 12:00)
export const DEFAULT_EXAM_OUTBOUND_TRIPS = [480, 700] as const; // 08:00, 11:40
export const DEFAULT_EXAM_RETURN_WAVES = [660, 900] as const; // 11:00, 15:00

/**
 * Canonical course-code key for matching schedules, master exam tables, and overrides.
 * Trims, uppercases, and strips all whitespace and dashes/underscores:
 * `"SHAR 203"`, `"shar-203"`, `"SHAR203"` -> `"SHAR203"`.
 */
export function normalizeCourseCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[\s\-_–—]+/g, "");
}

/**
 * Formats a course code nicely for display (e.g. `"SHAR203"` / `"shar-203"` -> `"SHAR 203"`).
 */
export function formatCourseCodeDisplay(code: string): string {
  const cleaned = code.trim().toUpperCase().replace(/[\s\-_–—]+/g, " ");
  const compact = /^([A-Z]{2,8})(\d{2,5}[A-Z]?)$/.exec(cleaned);
  if (compact) {
    return `${compact[1]} ${compact[2]}`;
  }
  return cleaned;
}

// ─── Pure Date-Scoped EXAM Trip Resolver (Client & Server Safe) ──────────────

export interface ExamDateScopedTripLike {
  mode?: TransportScheduleModeValue;
  direction: TransportTripDirectionValue;
  specificDate?: string | Date | null;
  departureMinute: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface ResolvedExamDateTrips<T extends ExamDateScopedTripLike> {
  trips: T[];
  isDateOverride: boolean;
}

function toIsoDateKey(val: string | Date | null | undefined): string | null {
  if (!val) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : null;
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = String(val.getUTCFullYear()).padStart(4, "0");
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return null;
}

/**
 * Resolves active EXAM trips for a specific `(dateStr, direction)`:
 * - Filters active trips with `mode === "EXAM"` (when `mode` is present) and `direction`.
 * - If at least one active trip exists with `specificDate === dateStr`, returns those date-specific
 *   trips (`isDateOverride: true`).
 * - Otherwise falls back to Default EXAM trips where `specificDate == null` (`isDateOverride: false`).
 */
export function resolveExamTripsForDate<T extends ExamDateScopedTripLike>(
  trips: readonly T[],
  dateStr: string,
  direction: TransportTripDirectionValue,
): ResolvedExamDateTrips<T> {
  const activeForDir = trips.filter(
    (t) =>
      (t.mode === undefined || t.mode === "EXAM") &&
      t.direction === direction &&
      t.isActive !== false,
  );

  const sortTrips = (list: T[]) =>
    [...list].sort(
      (a, b) =>
        a.departureMinute - b.departureMinute ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );

  const dateSpecific = activeForDir.filter((t) => toIsoDateKey(t.specificDate) === dateStr);
  if (dateSpecific.length > 0) {
    return {
      trips: sortTrips(dateSpecific),
      isDateOverride: true,
    };
  }

  const defaults = activeForDir.filter((t) => toIsoDateKey(t.specificDate) === null);
  return {
    trips: sortTrips(defaults),
    isDateOverride: false,
  };
}

/**
 * Returns sorted unique `YYYY-MM-DD` dates that have custom date-specific EXAM trip overrides.
 */
export function getDatesWithCustomExamTrips(
  trips: readonly ExamDateScopedTripLike[],
  direction?: TransportTripDirectionValue,
): string[] {
  const dates = new Set<string>();
  for (const t of trips) {
    if (t.mode !== undefined && t.mode !== "EXAM") continue;
    if (direction && t.direction !== direction) continue;
    const key = toIsoDateKey(t.specificDate);
    if (key) dates.add(key);
  }
  return [...dates].sort();
}

// ─── Zod Validation Schemas ─────────────────────────────────────────────────

function optionalTrimmedString(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional();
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

const courseCodeFieldSchema = z
  .string()
  .trim()
  .min(2, "courseCode is required")
  .max(32)
  .refine(
    (v) => normalizeCourseCode(v).length >= 2,
    "courseCode must contain at least 2 alphanumeric characters",
  );

export const examMasterEntryInputSchema = z
  .object({
    termId: optionalNullableUuid,
    courseCode: courseCodeFieldSchema,
    courseNameEn: optionalTrimmedString(160),
    courseNameAr: optionalTrimmedString(160),
    faculty: optionalTrimmedString(120),
    slotType: z.enum(EXAM_SLOT_TYPES).default("REGULAR"),
    examDate: isoCalendarDateSchema,
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    isOnline: z.boolean().default(false),
    building: optionalTrimmedString(120),
    room: optionalTrimmedString(60),
    zoneId: optionalNullableUuid,
    notes: optionalTrimmedString(400),
  })
  .refine((d) => d.endMinute > d.startMinute, {
    message: "endMinute must be greater than startMinute",
    path: ["endMinute"],
  });

export const updateExamMasterEntrySchema = z
  .object({
    courseCode: courseCodeFieldSchema.optional(),
    courseNameEn: optionalTrimmedString(160),
    courseNameAr: optionalTrimmedString(160),
    faculty: optionalTrimmedString(120),
    slotType: z.enum(EXAM_SLOT_TYPES).optional(),
    examDate: isoCalendarDateSchema.optional(),
    startMinute: z.number().int().min(0).max(1439).optional(),
    endMinute: z.number().int().min(1).max(1440).optional(),
    isOnline: z.boolean().optional(),
    building: optionalTrimmedString(120),
    room: optionalTrimmedString(60),
    zoneId: optionalNullableUuid,
    notes: optionalTrimmedString(400),
  })
  .refine(
    (d) =>
      d.startMinute === undefined ||
      d.endMinute === undefined ||
      d.endMinute > d.startMinute,
    {
      message: "endMinute must be greater than startMinute",
      path: ["endMinute"],
    },
  );

export const studentExamOverrideInputSchema = z
  .object({
    termId: optionalNullableUuid,
    courseCode: courseCodeFieldSchema,
    courseName: optionalTrimmedString(160),
    mode: z.enum(STUDENT_EXAM_OVERRIDE_MODES),
    masterEntryId: optionalNullableUuid,
    examDate: z.union([z.null(), isoCalendarDateSchema]).optional(),
    startMinute: z.number().int().min(0).max(1439).nullable().optional(),
    endMinute: z.number().int().min(1).max(1440).nullable().optional(),
    isOnline: z.boolean().default(false),
    building: optionalTrimmedString(120),
    room: optionalTrimmedString(60),
    notes: optionalTrimmedString(400),
  })
  .superRefine((d, ctx) => {
    if (d.mode === "CUSTOM_DATE") {
      if (!d.examDate) {
        ctx.addIssue({
          code: "custom",
          path: ["examDate"],
          message: "examDate is required when mode is CUSTOM_DATE",
        });
      }
      if (d.startMinute == null) {
        ctx.addIssue({
          code: "custom",
          path: ["startMinute"],
          message: "startMinute is required when mode is CUSTOM_DATE",
        });
      }
      if (d.endMinute == null) {
        ctx.addIssue({
          code: "custom",
          path: ["endMinute"],
          message: "endMinute is required when mode is CUSTOM_DATE",
        });
      }
      if (
        d.startMinute != null &&
        d.endMinute != null &&
        d.endMinute <= d.startMinute
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["endMinute"],
          message: "endMinute must be greater than startMinute",
        });
      }
    }

    if (d.mode === "USE_TAARUDH_MASTER" && !d.masterEntryId) {
      ctx.addIssue({
        code: "custom",
        path: ["masterEntryId"],
        message: "masterEntryId is required when mode is USE_TAARUDH_MASTER",
      });
    }
  });

export const examBulkImportRowSchema = z
  .object({
    courseCode: courseCodeFieldSchema,
    courseNameEn: optionalTrimmedString(160),
    courseNameAr: optionalTrimmedString(160),
    faculty: optionalTrimmedString(120),
    slotType: z.enum(EXAM_SLOT_TYPES).default("REGULAR"),
    examDate: isoCalendarDateSchema,
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    isOnline: z.boolean().default(false),
    building: optionalTrimmedString(120),
    room: optionalTrimmedString(60),
    zoneCode: optionalTrimmedString(48),
    notes: optionalTrimmedString(400),
  })
  .refine((d) => d.endMinute > d.startMinute, {
    message: "endTime must be after startTime",
    path: ["endMinute"],
  });

export type ExamMasterEntryInput = z.infer<typeof examMasterEntryInputSchema>;
export type UpdateExamMasterEntryInput = z.infer<typeof updateExamMasterEntrySchema>;
export type StudentExamOverrideInput = z.infer<typeof studentExamOverrideInputSchema>;
export type ExamBulkImportRowInput = z.infer<typeof examBulkImportRowSchema>;
