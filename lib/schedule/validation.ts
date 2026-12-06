import { z } from "zod";
import { ALL_DAYS } from "@/lib/schedule/time";

export const SCHEDULE_SOURCES = ["MANUAL", "PDF_SSB_DETAIL", "PDF_CLASSIC_GRID"] as const;
export const SCHEDULE_SESSION_TYPES = ["LECTURE", "LABORATORY", "TUTORIAL", "OTHER"] as const;

export type ScheduleSourceValue = (typeof SCHEDULE_SOURCES)[number];
export type ScheduleSessionTypeValue = (typeof SCHEDULE_SESSION_TYPES)[number];

/** Normalizes course codes into canonical uppercase spacing (e.g. "SHAR-220" / "shar  220" -> "SHAR 220"). */
export function normalizeCourseCode(raw: string): string {
  const collapsed = raw.trim().replace(/[-_\s]+/g, " ").toUpperCase();
  const compact = /^([A-Z]{2,6})(\d{2,4}[A-Z]?)$/.exec(collapsed);
  return compact ? `${compact[1]} ${compact[2]}` : collapsed;
}

function optionalTrimmedString(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional();
}

const optionalCourseCode = z
  .string()
  .trim()
  .max(32)
  .transform((v) => (v.length === 0 ? null : normalizeCourseCode(v)))
  .nullable()
  .optional();

const optionalDateField = z
  .union([
    z.null(),
    z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (v.length === 0) return null;
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00.000Z` : v;
        const parsed = new Date(iso);
        if (Number.isNaN(parsed.getTime())) {
          ctx.addIssue({ code: "custom", message: "must be a valid ISO date" });
          return z.NEVER;
        }
        return parsed;
      }),
  ])
  .optional();

export const createAcademicTermSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "required")
      .max(32)
      .regex(/^[A-Za-z0-9._-]+$/, "must contain only letters, numbers, '.', '_', or '-'"),
    nameEn: z.string().trim().min(1, "required").max(120),
    nameAr: z.string().trim().min(1, "required").max(120),
    isActive: z.boolean().default(false),
    startDate: optionalDateField,
    endDate: optionalDateField,
  })
  .refine((d) => !(d.startDate && d.endDate && d.endDate.getTime() < d.startDate.getTime()), {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  });

export const updateAcademicTermSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "required")
      .max(32)
      .regex(/^[A-Za-z0-9._-]+$/, "must contain only letters, numbers, '.', '_', or '-'")
      .optional(),
    nameEn: z.string().trim().min(1, "required").max(120).optional(),
    nameAr: z.string().trim().min(1, "required").max(120).optional(),
    isActive: z.boolean().optional(),
    startDate: optionalDateField,
    endDate: optionalDateField,
  })
  .refine((d) => !(d.startDate && d.endDate && d.endDate.getTime() < d.startDate.getTime()), {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
  });

export const scheduleEntryInputSchema = z
  .object({
    crn: optionalTrimmedString(20),
    courseCode: optionalCourseCode,
    section: optionalTrimmedString(20),
    courseName: z.string().trim().min(1, "required").max(200),
    creditHours: z.number().finite().min(0).max(30).nullable().optional(),
    sessionType: z.enum(SCHEDULE_SESSION_TYPES).default("LECTURE"),
    dayOfWeek: z.enum(ALL_DAYS),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    campus: optionalTrimmedString(80),
    building: optionalTrimmedString(80),
    room: optionalTrimmedString(40),
    instructor: optionalTrimmedString(200),
    color: optionalTrimmedString(32),
  })
  .refine((d) => d.endMinute > d.startMinute, {
    message: "endMinute must be greater than startMinute",
    path: ["endMinute"],
  });

export const upsertMyScheduleSchema = z.object({
  termId: optionalTrimmedString(128),
  needsTransport: z.boolean(),
  source: z.enum(SCHEDULE_SOURCES).default("MANUAL"),
  sourceFileId: optionalTrimmedString(128),
  notes: optionalTrimmedString(500),
  entries: z.array(scheduleEntryInputSchema).max(60),
});

export type CreateAcademicTermInput = z.infer<typeof createAcademicTermSchema>;
export type UpdateAcademicTermInput = z.infer<typeof updateAcademicTermSchema>;
export type ScheduleEntryInput = z.infer<typeof scheduleEntryInputSchema>;
export type UpsertMyScheduleInput = z.infer<typeof upsertMyScheduleSchema>;
