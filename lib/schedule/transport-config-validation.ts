import { z } from "zod";
import { ALL_DAYS, isOnlineScheduleEntry } from "@/lib/schedule/time";
import { isoCalendarDateSchema } from "@/lib/schedule/validation";

export const TRANSPORT_SCHEDULE_MODES = ["REGULAR", "EXAM", "BREAK"] as const;
export const TRANSPORT_TRIP_MODES = ["REGULAR", "EXAM"] as const;
export const TRANSPORT_TRIP_DIRECTIONS = ["OUTBOUND", "RETURN"] as const;
export const STUDENT_BUS_CHECKIN_STATUSES = ["NOT_RIDING", "EARLY_RETURN"] as const;

export type TransportScheduleModeValue = (typeof TRANSPORT_SCHEDULE_MODES)[number];
export type TransportTripModeValue = (typeof TRANSPORT_TRIP_MODES)[number];
export type TransportTripDirectionValue = (typeof TRANSPORT_TRIP_DIRECTIONS)[number];
export type StudentBusCheckinStatusValue = (typeof STUDENT_BUS_CHECKIN_STATUSES)[number];

export const DEFAULT_OUTBOUND_CUTOFF_MINUTE = 600; // 10:00
export const DEFAULT_EARLY_RELEASE_MIN_DURATION = 150; // 2.5h (catches 3h classes = 170m)
export const DEFAULT_OUTBOUND_TRIPS = [440, 560] as const; // 07:20, 09:20
export const DEFAULT_DB_RETURN_WAVES = [720, 780, 900] as const; // 12:00, 13:00, 15:00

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

const buildingAliasesSchema = z
  .array(z.string().trim().min(1).max(80))
  .max(50)
  .transform((items) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of items) {
      const cleaned = raw.trim().replace(/\s+/g, " ");
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(cleaned);
      }
    }
    return out;
  });

export const updateTransportConfigSchema = z.object({
  showBusScheduleToStudents: z.boolean().optional(),
  showReturnWavesOnly: z.boolean().optional(),
  enableBusCheckin: z.boolean().optional(),
  activeMode: z.enum(TRANSPORT_SCHEDULE_MODES).optional(),
  outboundCutoffMinute: z.number().int().min(0).max(1439).optional(),
  earlyReleaseMinDuration: z.number().int().min(30).max(480).optional(),
  examSessionCutoffMinute: z.number().int().min(0).max(1439).optional(),
  noticeEn: optionalTrimmedString(500),
  noticeAr: optionalTrimmedString(500),
  examNoticeEn: optionalTrimmedString(500),
  examNoticeAr: optionalTrimmedString(500),
  breakNoticeEn: optionalTrimmedString(500),
  breakNoticeAr: optionalTrimmedString(500),
});

export const createTransportZoneSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "required")
    .max(48)
    .regex(/^[A-Za-z0-9_-]+$/, "must contain only letters, numbers, '_', or '-'")
    .transform((v) => v.toUpperCase()),
  nameEn: z.string().trim().min(1, "required").max(120),
  nameAr: z.string().trim().min(1, "required").max(120),
  buildingAliases: buildingAliasesSchema.default([]),
  isDefaultFallback: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const updateTransportZoneSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "required")
    .max(48)
    .regex(/^[A-Za-z0-9_-]+$/, "must contain only letters, numbers, '_', or '-'")
    .transform((v) => v.toUpperCase())
    .optional(),
  nameEn: z.string().trim().min(1, "required").max(120).optional(),
  nameAr: z.string().trim().min(1, "required").max(120).optional(),
  buildingAliases: buildingAliasesSchema.optional(),
  isDefaultFallback: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const createTransportBusSchema = z.object({
  name: z.string().trim().min(1, "required").max(80),
  plateNumber: optionalTrimmedString(40),
  capacity: z.number().int().min(1).max(120),
  driverName: optionalTrimmedString(120),
  driverPhone: optionalTrimmedString(40),
  color: optionalTrimmedString(32),
  notes: optionalTrimmedString(300),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const updateTransportBusSchema = z.object({
  name: z.string().trim().min(1, "required").max(80).optional(),
  plateNumber: optionalTrimmedString(40),
  capacity: z.number().int().min(1).max(120).optional(),
  driverName: optionalTrimmedString(120),
  driverPhone: optionalTrimmedString(40),
  color: optionalTrimmedString(32),
  notes: optionalTrimmedString(300),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const tripAssignmentInputSchema = z.object({
  busId: z.string().uuid("must be a valid bus ID"),
  zoneId: optionalNullableUuid,
  waitingPointEn: optionalTrimmedString(160),
  waitingPointAr: optionalTrimmedString(160),
  notes: optionalTrimmedString(300),
});

const uniqueAssignmentsSchema = z
  .array(tripAssignmentInputSchema)
  .max(20)
  .refine(
    (items) => new Set(items.map((a) => a.busId)).size === items.length,
    "duplicate busId in trip assignments",
  );

export const createTransportTripSchema = z.object({
  mode: z.enum(TRANSPORT_TRIP_MODES).default("REGULAR"),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS),
  dayOfWeek: z.enum(ALL_DAYS).nullable().optional(),
  specificDate: isoCalendarDateSchema.nullable().optional(),
  departureMinute: z.number().int().min(0).max(1439),
  labelEn: optionalTrimmedString(120),
  labelAr: optionalTrimmedString(120),
  waitingPointEn: optionalTrimmedString(160),
  waitingPointAr: optionalTrimmedString(160),
  notesEn: optionalTrimmedString(300),
  notesAr: optionalTrimmedString(300),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
  assignments: uniqueAssignmentsSchema.optional(),
});

export const updateTransportTripSchema = z.object({
  mode: z.enum(TRANSPORT_TRIP_MODES).optional(),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS).optional(),
  dayOfWeek: z.enum(ALL_DAYS).nullable().optional(),
  specificDate: isoCalendarDateSchema.nullable().optional(),
  departureMinute: z.number().int().min(0).max(1439).optional(),
  labelEn: optionalTrimmedString(120),
  labelAr: optionalTrimmedString(120),
  waitingPointEn: optionalTrimmedString(160),
  waitingPointAr: optionalTrimmedString(160),
  notesEn: optionalTrimmedString(300),
  notesAr: optionalTrimmedString(300),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  assignments: uniqueAssignmentsSchema.optional(),
});

export const applyDayScheduleTripSchema = z.object({
  departureMinute: z.number().int().min(0).max(1439),
  labelEn: optionalTrimmedString(120),
  labelAr: optionalTrimmedString(120),
  waitingPointEn: optionalTrimmedString(160),
  waitingPointAr: optionalTrimmedString(160),
  notesEn: optionalTrimmedString(300),
  notesAr: optionalTrimmedString(300),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
  assignments: uniqueAssignmentsSchema.default([]),
});

export const applyDayScheduleSchema = z.object({
  mode: z.enum(TRANSPORT_TRIP_MODES).default("REGULAR"),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS),
  dayOfWeek: z.enum(ALL_DAYS).nullable().optional(),
  specificDate: isoCalendarDateSchema.nullable().optional(),
  trips: z.array(applyDayScheduleTripSchema).min(1).max(20),
});

export const upsertStudentBusCheckinSchema = z
  .object({
    date: isoCalendarDateSchema,
    status: z.enum(STUDENT_BUS_CHECKIN_STATUSES),
    returnWaveMinute: z.number().int().min(0).max(1439).nullable().optional(),
    reason: optionalTrimmedString(200),
  })
  .refine(
    (d) =>
      d.status !== "EARLY_RETURN" ||
      (typeof d.returnWaveMinute === "number" &&
        Number.isInteger(d.returnWaveMinute) &&
        d.returnWaveMinute >= 0 &&
        d.returnWaveMinute < 1440),
    {
      message: "returnWaveMinute is required when status is EARLY_RETURN",
      path: ["returnWaveMinute"],
    },
  );

export type UpdateTransportConfigInput = z.infer<typeof updateTransportConfigSchema>;
export type CreateTransportZoneInput = z.infer<typeof createTransportZoneSchema>;
export type UpdateTransportZoneInput = z.infer<typeof updateTransportZoneSchema>;
export type CreateTransportBusInput = z.infer<typeof createTransportBusSchema>;
export type UpdateTransportBusInput = z.infer<typeof updateTransportBusSchema>;
export type TripAssignmentInput = z.infer<typeof tripAssignmentInputSchema>;
export type CreateTransportTripInput = z.infer<typeof createTransportTripSchema>;
export type UpdateTransportTripInput = z.infer<typeof updateTransportTripSchema>;
export type ApplyDayScheduleInput = z.infer<typeof applyDayScheduleSchema>;
export type UpsertStudentBusCheckinInput = z.infer<typeof upsertStudentBusCheckinSchema>;

// ─── Pure Zone Resolution Helper (Client & Server Safe) ─────────────────────

export interface TransportZoneLike {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  buildingAliases: readonly string[];
  isDefaultFallback: boolean;
  sortOrder: number;
}

/**
 * Resolves a class building/campus to a configured TransportZone:
 * 1. Returns `null` if the location itself indicates an online/remote class.
 * 2. Scans all non-fallback zones ordered by `sortOrder` asc; matches the first zone where
 *    any trimmed alias is a case-insensitive substring of `building` or `campus`.
 * 3. Falls back to the zone flagged `isDefaultFallback === true` (e.g. `MADINAH_JAMIYYAH`).
 */
export function resolveBuildingZone<T extends TransportZoneLike>(
  building: string | null | undefined,
  campus: string | null | undefined,
  zones: readonly T[],
): T | null {
  if (zones.length === 0) return null;
  if (isOnlineScheduleEntry({ building, campus, room: null })) {
    return null;
  }

  const haystacks = [building, campus]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim().replace(/\s+/g, " ").toLowerCase());

  const nonFallback = zones
    .filter((z) => !z.isDefaultFallback)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (haystacks.length > 0) {
    for (const zone of nonFallback) {
      for (const rawAlias of zone.buildingAliases) {
        const alias = rawAlias.trim().replace(/\s+/g, " ").toLowerCase();
        if (!alias) continue;
        if (haystacks.some((h) => h.includes(alias))) {
          return zone;
        }
      }
    }
  }

  return zones.find((z) => z.isDefaultFallback) ?? null;
}

// ─── Pure Board Visibility Resolution (REGULAR / EXAM / BREAK) ──────────────

export interface TransportBoardVisibilityInput {
  activeMode: TransportScheduleModeValue;
  showBusScheduleToStudents: boolean;
  showReturnWavesOnly: boolean;
  enableBusCheckin: boolean;
}

export interface TransportBoardVisibilityResult {
  isBreakMode: boolean;
  isExamMode: boolean;
  showBusSchedule: boolean;
  showReturnWavesOnly: boolean;
  enableBusCheckin: boolean;
}

/**
 * Resolves effective Student Dashboard bus board visibility without mutating persisted
 * Admin toggles. When `activeMode === "BREAK"`, student callers have bus schedule and
 * 1-tap check-in paused (`false`), while persisted config flags remain intact for when
 * Admin switches back to `REGULAR` or `EXAM`.
 */
export function resolveStudentBoardVisibility(
  config: TransportBoardVisibilityInput,
  isStudent: boolean,
): TransportBoardVisibilityResult {
  const isBreakMode = config.activeMode === "BREAK";
  const isExamMode = config.activeMode === "EXAM";

  if (isBreakMode && isStudent) {
    return {
      isBreakMode: true,
      isExamMode: false,
      showBusSchedule: false,
      showReturnWavesOnly: config.showReturnWavesOnly,
      enableBusCheckin: false,
    };
  }

  return {
    isBreakMode,
    isExamMode,
    showBusSchedule: isStudent ? config.showBusScheduleToStudents : true,
    showReturnWavesOnly: config.showReturnWavesOnly,
    enableBusCheckin: config.enableBusCheckin,
  };
}
