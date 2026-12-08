import { z } from "zod";
import {
  ALL_DAYS,
  formatMinuteTo24h,
  isOnlineScheduleEntry,
  LONG_GAP_THRESHOLD_MINUTES,
  parseTime24hToMinute,
  SAUDI_ACADEMIC_DAYS,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  DEFAULT_EARLY_RELEASE_MIN_DURATION,
  DEFAULT_OUTBOUND_CUTOFF_MINUTE,
  DEFAULT_OUTBOUND_TRIPS,
  resolveBuildingZone,
  type TransportZoneLike,
} from "@/lib/schedule/transport-config-validation";

export {
  DEFAULT_EARLY_RELEASE_MIN_DURATION,
  DEFAULT_OUTBOUND_CUTOFF_MINUTE,
  DEFAULT_OUTBOUND_TRIPS,
  isOnlineScheduleEntry,
  resolveBuildingZone,
};

export const AFTER_LAST_WAVE_KEY = "AFTER_LAST_WAVE";
export const DEFAULT_RETURN_WAVES = [720, 780, 840, 900] as const; // 12:00, 13:00, 14:00, 15:00
export const ALT_RETURN_WAVES = [720, 780, 900] as const; // 12:00, 13:00, 15:00
export const DEFAULT_BUS_CAPACITIES = [55, 45, 30] as const;

export const TRANSPORT_MODES = ["WEEKLY", "DATE"] as const;
export const TRANSPORT_BUCKET_MODES = ["WAVE", "EXACT_30M"] as const;

export type TransportMode = (typeof TRANSPORT_MODES)[number];
export type TransportBucketMode = (typeof TRANSPORT_BUCKET_MODES)[number];
export type BusAllocationStatus = "OK" | "NEAR_FULL" | "OVER_CAPACITY";

export interface BusAllocationEstimate {
  riderCount: number;
  busesNeeded: number;
  allocatedBuses: number[];
  allocatedCapacity: number;
  totalFleetCapacity: number;
  remainingSeats: number;
  overflowRiders: number;
  loadPercent: number;
  status: BusAllocationStatus;
}

/**
 * Pure fleet allocation estimator: sorts bus capacities descending and allocates buses
 * greedily until allocatedCapacity >= riderCount or the entire fleet is used.
 */
export function estimateBusAllocation(
  riderCount: number,
  busCapacities: readonly number[],
): BusAllocationEstimate {
  const safeRiders = Math.max(0, Math.floor(riderCount));
  const sortedFleet = [...busCapacities]
    .filter((c) => Number.isInteger(c) && c > 0)
    .sort((a, b) => b - a);

  const totalFleetCapacity = sortedFleet.reduce((sum, c) => sum + c, 0);

  if (safeRiders === 0) {
    return {
      riderCount: 0,
      busesNeeded: 0,
      allocatedBuses: [],
      allocatedCapacity: 0,
      totalFleetCapacity,
      remainingSeats: 0,
      overflowRiders: 0,
      loadPercent: 0,
      status: "OK",
    };
  }

  const allocatedBuses: number[] = [];
  let allocatedCapacity = 0;

  for (const cap of sortedFleet) {
    allocatedBuses.push(cap);
    allocatedCapacity += cap;
    if (allocatedCapacity >= safeRiders) break;
  }

  const overflowRiders = Math.max(0, safeRiders - totalFleetCapacity);
  const remainingSeats = Math.max(0, allocatedCapacity - safeRiders);
  const loadPercent =
    allocatedCapacity > 0 ? Math.round((safeRiders / allocatedCapacity) * 100) : 100;

  let status: BusAllocationStatus = "OK";
  if (safeRiders > totalFleetCapacity) {
    status = "OVER_CAPACITY";
  } else if (loadPercent >= 85) {
    status = "NEAR_FULL";
  }

  return {
    riderCount: safeRiders,
    busesNeeded: allocatedBuses.length,
    allocatedBuses,
    allocatedCapacity,
    totalFleetCapacity,
    remainingSeats,
    overflowRiders,
    loadPercent,
    status,
  };
}

const WEEKDAY_SHORT_TO_ENUM: Record<string, ScheduleDayOfWeek> = {
  Sun: "SUNDAY",
  Mon: "MONDAY",
  Tue: "TUESDAY",
  Wed: "WEDNESDAY",
  Thu: "THURSDAY",
  Fri: "FRIDAY",
  Sat: "SATURDAY",
};

/** Returns today's weekday in `Asia/Riyadh`, falling back to SUNDAY on Fri/Sat when requested. */
export function getRiyadhTodayDayOfWeek(academicFallback = true): ScheduleDayOfWeek {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
  }).format(new Date());
  const mapped = WEEKDAY_SHORT_TO_ENUM[weekday] ?? "SUNDAY";
  if (academicFallback && !SAUDI_ACADEMIC_DAYS.includes(mapped as (typeof SAUDI_ACADEMIC_DAYS)[number])) {
    return "SUNDAY";
  }
  return mapped;
}

export interface RiyadhDateRange {
  isoDate: string;
  dayOfWeek: ScheduleDayOfWeek;
  /** Instant of 00:00:00.000 Asia/Riyadh (+03:00) expressed in UTC. */
  startUtc: Date;
  /** Instant of 23:59:59.999 Asia/Riyadh (+03:00) expressed in UTC. */
  endUtc: Date;
  /** Midnight UTC representation of the calendar date for PostgreSQL `@db.Date` comparisons. */
  dateOnlyUtc: Date;
}

/**
 * Validates `YYYY-MM-DD` and converts it into both its `Asia/Riyadh` (+03:00) day bounds
 * (`startUtc`..`endUtc`), its Riyadh weekday, and the UTC calendar date for `@db.Date` queries.
 */
export function getRiyadhDateRange(isoDate: string): RiyadhDateRange | null {
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Verify calendar rollover (e.g. reject 2026-02-31)
  const dateOnlyUtc = new Date(Date.UTC(year, month - 1, day));
  if (
    dateOnlyUtc.getUTCFullYear() !== year ||
    dateOnlyUtc.getUTCMonth() + 1 !== month ||
    dateOnlyUtc.getUTCDate() !== day
  ) {
    return null;
  }

  const startUtc = new Date(`${trimmed}T00:00:00.000+03:00`);
  const endUtc = new Date(`${trimmed}T23:59:59.999+03:00`);
  const riyadhNoon = new Date(`${trimmed}T12:00:00+03:00`);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "short",
  }).format(riyadhNoon);
  const dayOfWeek = WEEKDAY_SHORT_TO_ENUM[weekday];
  if (!dayOfWeek) return null;

  return { isoDate: trimmed, dayOfWeek, startUtc, endUtc, dateOnlyUtc };
}

/** Validates YYYY-MM-DD as a real calendar date and derives its weekday in Asia/Riyadh (UTC+3). */
export function parseRiyadhDateToDayOfWeek(isoDate: string): ScheduleDayOfWeek | null {
  return getRiyadhDateRange(isoDate)?.dayOfWeek ?? null;
}

export interface DayStudentAggregation {
  earliestStartMinute: number;
  latestEndMinute: number;
  firstBuilding: string | null;
  firstCampus: string | null;
  lastBuilding: string | null;
  lastCampus: string | null;
  lastEntryStartMinute: number;
  lastEntryEndMinute: number;
  lastEntryDurationMinutes: number;
  maxGapMinutes: number;
  gapWindow: string | null;
  hasLongGap: boolean;
  sessionCount: number;
}

/**
 * Aggregates a student's sessions for a single weekday into earliest start, latest end,
 * first/last buildings & campuses, last-session duration (for early-release spillover),
 * and longest inter-class gap (`hasLongGap` when `>= 180` minutes).
 */
export function aggregateStudentDayEntries(
  entries: ReadonlyArray<{
    startMinute: number;
    endMinute: number;
    building: string | null;
    campus?: string | null;
  }>,
): DayStudentAggregation {
  const sorted = [...entries].sort((a, b) =>
    a.startMinute !== b.startMinute ? a.startMinute - b.startMinute : a.endMinute - b.endMinute,
  );

  const earliestStartMinute = sorted[0].startMinute;
  const firstBuilding = sorted[0].building ?? null;
  const firstCampus = sorted[0].campus ?? null;

  let latestEntry = sorted[0];
  let runningMaxEnd = sorted[0].endMinute;
  let maxGapMinutes = 0;
  let gapStart = 0;
  let gapEnd = 0;

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur.startMinute > runningMaxEnd) {
      const gap = cur.startMinute - runningMaxEnd;
      if (gap > maxGapMinutes) {
        maxGapMinutes = gap;
        gapStart = runningMaxEnd;
        gapEnd = cur.startMinute;
      }
    }
    if (cur.endMinute > runningMaxEnd) {
      runningMaxEnd = cur.endMinute;
    }
    if (cur.endMinute >= latestEntry.endMinute) {
      latestEntry = cur;
    }
  }

  return {
    earliestStartMinute,
    latestEndMinute: latestEntry.endMinute,
    firstBuilding,
    firstCampus,
    lastBuilding: latestEntry.building ?? null,
    lastCampus: latestEntry.campus ?? null,
    lastEntryStartMinute: latestEntry.startMinute,
    lastEntryEndMinute: latestEntry.endMinute,
    lastEntryDurationMinutes: Math.max(0, latestEntry.endMinute - latestEntry.startMinute),
    maxGapMinutes,
    gapWindow:
      maxGapMinutes > 0
        ? `${formatMinuteTo24h(gapStart)}–${formatMinuteTo24h(gapEnd)}`
        : null,
    hasLongGap: maxGapMinutes >= LONG_GAP_THRESHOLD_MINUTES,
    sessionCount: sorted.length,
  };
}

/** Maps a student's latest end minute to either the next return bus wave or a 30-min slot. */
export function resolveReturnBucket(
  latestEndMinute: number,
  bucketMode: TransportBucketMode,
  waves: readonly number[],
): { key: string; minute: number | null; label: string } {
  if (bucketMode === "EXACT_30M") {
    const slot = Math.min(1440, Math.ceil(latestEndMinute / 30) * 30);
    const label = formatMinuteTo24h(slot);
    return { key: String(slot), minute: slot, label };
  }

  for (const w of waves) {
    if (w >= latestEndMinute) {
      const label = formatMinuteTo24h(w);
      return { key: String(w), minute: w, label };
    }
  }

  const lastLabel = waves.length > 0 ? formatMinuteTo24h(waves[waves.length - 1]) : "15:00";
  return {
    key: AFTER_LAST_WAVE_KEY,
    minute: null,
    label: `>${lastLabel}`,
  };
}

export function resolveOutboundSlot(
  earliestStartMinute: number,
  bucketMode: TransportBucketMode,
): { key: string; minute: number; label: string } {
  const slot =
    bucketMode === "EXACT_30M"
      ? Math.floor(earliestStartMinute / 30) * 30
      : earliestStartMinute;
  const label = formatMinuteTo24h(slot);
  return { key: String(slot), minute: slot, label };
}

/**
 * Maps a student's earliest in-person class start minute to one of the configured fixed
 * outbound departure trips (default `07:20` & `09:20` with cutoff `10:00`):
 * - `earliestStartMinute < outboundCutoffMinute` (e.g. `08:00`, `09:00`) -> first trip (`07:20`).
 * - `earliestStartMinute >= outboundCutoffMinute` (e.g. `10:00`, `11:00`, `13:00`) -> second trip (`09:20`).
 * In `EXACT_30M` mode, falls back to 30-minute class-start bucketing.
 */
export function resolveOutboundTrip(
  earliestStartMinute: number,
  outboundTrips: readonly number[] = DEFAULT_OUTBOUND_TRIPS,
  outboundCutoffMinute: number = DEFAULT_OUTBOUND_CUTOFF_MINUTE,
  bucketMode: TransportBucketMode = "WAVE",
): { key: string; minute: number; label: string } {
  if (bucketMode === "EXACT_30M") {
    return resolveOutboundSlot(earliestStartMinute, "EXACT_30M");
  }

  const sortedTrips = [...outboundTrips]
    .filter((m) => Number.isInteger(m) && m >= 0 && m < 1440)
    .sort((a, b) => a - b);

  if (sortedTrips.length === 0) {
    return resolveOutboundSlot(earliestStartMinute, "WAVE");
  }

  let chosenMinute: number;
  if (sortedTrips.length === 1 || earliestStartMinute < outboundCutoffMinute) {
    chosenMinute = sortedTrips[0];
  } else {
    chosenMinute = sortedTrips[1];
  }

  return {
    key: String(chosenMinute),
    minute: chosenMinute,
    label: formatMinuteTo24h(chosenMinute),
  };
}

/**
 * Passive early-release spillover detector:
 * If the student's final in-person class has duration `>= earlyReleaseMinDuration` (e.g. 3h = 170m >= 150m)
 * AND started before the immediately preceding return wave (`lastEntryStartMinute < prevWave`),
 * returns `prevWave` as a passive spillover candidate wave; otherwise returns `null`.
 */
export function computeEarlyReleaseSpilloverWave(params: {
  lastEntryStartMinute: number;
  lastEntryEndMinute: number;
  mappedReturnWaveMinute: number | null;
  returnWaves: readonly number[];
  earlyReleaseMinDuration?: number;
}): number | null {
  const {
    lastEntryStartMinute,
    lastEntryEndMinute,
    mappedReturnWaveMinute,
    returnWaves,
    earlyReleaseMinDuration = DEFAULT_EARLY_RELEASE_MIN_DURATION,
  } = params;

  const duration = lastEntryEndMinute - lastEntryStartMinute;
  if (duration < earlyReleaseMinDuration) return null;

  const sortedWaves = [...returnWaves]
    .filter((m) => Number.isInteger(m) && m >= 0 && m <= 1440)
    .sort((a, b) => a - b);
  if (sortedWaves.length === 0) return null;

  let prevWave: number | null = null;
  if (mappedReturnWaveMinute === null) {
    prevWave = sortedWaves[sortedWaves.length - 1] ?? null;
  } else {
    for (let i = sortedWaves.length - 1; i >= 0; i--) {
      if (sortedWaves[i] < mappedReturnWaveMinute) {
        prevWave = sortedWaves[i];
        break;
      }
    }
  }

  if (prevWave === null) return null;
  return lastEntryStartMinute < prevWave ? prevWave : null;
}

export interface StudentBusCheckinLike {
  status: "NOT_RIDING" | "EARLY_RETURN";
  returnWaveMinute: number | null;
  reason?: string | null;
}

export interface AppliedStudentCheckinOutcome {
  optedOut: boolean;
  isEarlyReturnCheckin: boolean;
  effectiveReturnBucket: { key: string; minute: number | null; label: string };
}

/**
 * Active Layer: applies a student's 1-tap `StudentBusCheckin` ONLY in `DATE` mode.
 * - `WEEKLY` mode ignores all check-ins.
 * - `NOT_RIDING` opts the student out of both Outbound and Return bus demand for that date.
 * - `EARLY_RETURN` keeps Outbound unchanged and moves Return to `checkin.returnWaveMinute`.
 */
export function applyStudentBusCheckin(params: {
  mode: TransportMode;
  checkin: StudentBusCheckinLike | null | undefined;
  defaultReturnBucket: { key: string; minute: number | null; label: string };
  bucketMode: TransportBucketMode;
  waves: readonly number[];
}): AppliedStudentCheckinOutcome {
  const { mode, checkin, defaultReturnBucket, bucketMode, waves } = params;

  if (mode !== "DATE" || !checkin) {
    return {
      optedOut: false,
      isEarlyReturnCheckin: false,
      effectiveReturnBucket: defaultReturnBucket,
    };
  }

  if (checkin.status === "NOT_RIDING") {
    return {
      optedOut: true,
      isEarlyReturnCheckin: false,
      effectiveReturnBucket: defaultReturnBucket,
    };
  }

  if (checkin.status === "EARLY_RETURN" && checkin.returnWaveMinute != null) {
    const targetMin = checkin.returnWaveMinute;
    const effectiveReturnBucket =
      bucketMode === "WAVE"
        ? {
            key: String(targetMin),
            minute: targetMin,
            label: formatMinuteTo24h(targetMin),
          }
        : resolveReturnBucket(targetMin, bucketMode, waves);
    return {
      optedOut: false,
      isEarlyReturnCheckin: true,
      effectiveReturnBucket,
    };
  }

  return {
    optedOut: false,
    isEarlyReturnCheckin: false,
    effectiveReturnBucket: defaultReturnBucket,
  };
}

export function normalizeBuildingKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function matchesBuildingFilter(
  entryBuilding: string | null | undefined,
  filterBuilding: string | null,
): boolean {
  if (!filterBuilding) return true;
  if (!entryBuilding) return false;
  return normalizeBuildingKey(entryBuilding) === normalizeBuildingKey(filterBuilding);
}

export interface BusFilterEntryLike {
  id: string;
  dayOfWeek: ScheduleDayOfWeek;
  startMinute: number;
  endMinute: number;
  campus?: string | null;
  building: string | null;
  room?: string | null;
  isOnline?: boolean | null;
}

export interface BusCampusOverrideLike {
  type: "SUSPENDED" | "ONLINE_ONLY";
  building: string | null;
}

export interface BusEntryExceptionLike {
  entryId: string;
  type: "CANCELLED" | "ONLINE";
}

export interface EffectiveBusEntriesResult<T extends BusFilterEntryLike> {
  entries: T[];
  overriddenByCampusCount: number;
  excludedOnlineCount: number;
  excludedExceptionCount: number;
  cancelledExceptionCount: number;
  onlineExceptionCount: number;
  excludedExceptionTypes: Array<"CANCELLED" | "ONLINE">;
}

/**
 * Pure 3-layer bus-eligibility filter for a student's schedule entries on a single weekday:
 * - Layer 1 (always): excludes `isOnlineScheduleEntry(entry)` (`entry.isOnline === true` or online text)
 *   and applies optional `buildingFilter`.
 * - In `WEEKLY` mode: ignores Layer 2 (`ScheduleEntryException`) and Layer 3 (`CampusDayOverride`)
 *   so routine weekly bus projections remain pure.
 * - In `DATE` mode:
 *   - Layer 3: campus-wide override (`building === null`) excludes all sessions; building-specific
 *     override excludes entries whose normalized building matches.
 *   - Layer 2: per-entry `CANCELLED` or `ONLINE` exception excludes that specific entry.
 */
export function filterEffectiveInPersonEntriesForBus<T extends BusFilterEntryLike>(params: {
  entries: readonly T[];
  dayOfWeek: ScheduleDayOfWeek;
  mode: TransportMode;
  buildingFilter?: string | null;
  zoneFilterId?: string | null;
  zones?: readonly TransportZoneLike[];
  campusOverrides?: readonly BusCampusOverrideLike[];
  entryExceptionsByEntryId?: ReadonlyMap<string, BusEntryExceptionLike>;
}): EffectiveBusEntriesResult<T> {
  const {
    entries,
    dayOfWeek,
    mode,
    buildingFilter = null,
    zoneFilterId = null,
    zones = [],
    campusOverrides = [],
    entryExceptionsByEntryId,
  } = params;

  const hasCampusWideOverride =
    mode === "DATE" && campusOverrides.some((ov) => ov.building === null);
  const overriddenBuildingKeys =
    mode === "DATE"
      ? new Set(
          campusOverrides
            .filter((ov): ov is BusCampusOverrideLike & { building: string } => Boolean(ov.building))
            .map((ov) => normalizeBuildingKey(ov.building)),
        )
      : new Set<string>();

  const kept: T[] = [];
  let overriddenByCampusCount = 0;
  let excludedOnlineCount = 0;
  let excludedExceptionCount = 0;
  let cancelledExceptionCount = 0;
  let onlineExceptionCount = 0;
  const exceptionTypesSet = new Set<"CANCELLED" | "ONLINE">();

  for (const entry of entries) {
    if (entry.dayOfWeek !== dayOfWeek) continue;

    if (isOnlineScheduleEntry(entry)) {
      excludedOnlineCount++;
      continue;
    }

    if (!matchesBuildingFilter(entry.building, buildingFilter)) {
      continue;
    }

    if (zoneFilterId && zones.length > 0) {
      const resolvedZone = resolveBuildingZone(entry.building, entry.campus, zones);
      if (!resolvedZone || resolvedZone.id !== zoneFilterId) {
        continue;
      }
    }

    if (mode === "DATE") {
      if (hasCampusWideOverride) {
        overriddenByCampusCount++;
        continue;
      }
      if (
        entry.building &&
        overriddenBuildingKeys.has(normalizeBuildingKey(entry.building))
      ) {
        overriddenByCampusCount++;
        continue;
      }

      const ex = entryExceptionsByEntryId?.get(entry.id);
      if (ex) {
        excludedExceptionCount++;
        if (ex.type === "CANCELLED") cancelledExceptionCount++;
        else onlineExceptionCount++;
        exceptionTypesSet.add(ex.type);
        continue;
      }
    }

    kept.push(entry);
  }

  return {
    entries: kept,
    overriddenByCampusCount,
    excludedOnlineCount,
    excludedExceptionCount,
    cancelledExceptionCount,
    onlineExceptionCount,
    excludedExceptionTypes: [...exceptionTypesSet],
  };
}

export function parseWavesCsv(raw: string): number[] | null {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 12) return null;

  const set = new Set<number>();
  for (const part of parts) {
    if (/^\d{1,2}:\d{2}$/.test(part)) {
      try {
        const m = parseTime24hToMinute(part);
        if (m < 0 || m > 1440) return null;
        set.add(m);
      } catch {
        return null;
      }
    } else if (/^\d{1,4}$/.test(part)) {
      const m = Number(part);
      if (!Number.isInteger(m) || m < 0 || m > 1440) return null;
      set.add(m);
    } else {
      return null;
    }
  }

  return [...set].sort((a, b) => a - b);
}

export function parseBusCapacitiesCsv(raw: string): number[] | null {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 10) return null;

  const capacities: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 1 || n > 120) return null;
    capacities.push(n);
  }
  return capacities;
}

const rawAnalyticsQuerySchema = z.object({
  termId: z.string().trim().min(1).max(128).optional(),
  mode: z.enum(TRANSPORT_MODES).default("WEEKLY"),
  day: z.enum([...ALL_DAYS, "ALL"] as const).optional(),
  date: z.string().trim().optional(),
  building: z.string().trim().max(80).optional(),
  zoneId: z.string().trim().max(128).optional(),
  bucketMode: z.enum(TRANSPORT_BUCKET_MODES).default("WAVE"),
  waves: z.string().trim().optional(),
  busCapacities: z.string().trim().optional(),
});

export interface ParsedTransportAnalyticsQuery {
  termId: string | null;
  mode: TransportMode;
  dayFilter: ScheduleDayOfWeek | "ALL";
  selectedDay: ScheduleDayOfWeek;
  date: string | null;
  building: string | null;
  zoneId: string | null;
  bucketMode: TransportBucketMode;
  waves: number[];
  busCapacities: number[];
  hasWavesOverride?: boolean;
  hasBusCapacitiesOverride?: boolean;
}

export function parseTransportAnalyticsQuery(
  searchParams: URLSearchParams,
): ParsedTransportAnalyticsQuery {
  const raw = rawAnalyticsQuerySchema.parse({
    termId: searchParams.get("termId") || undefined,
    mode: (searchParams.get("mode")?.toUpperCase() as TransportMode | undefined) || undefined,
    day: (searchParams.get("day")?.toUpperCase() as ScheduleDayOfWeek | "ALL" | undefined) || undefined,
    date: searchParams.get("date") || undefined,
    building: searchParams.get("building") || undefined,
    zoneId: searchParams.get("zoneId") || undefined,
    bucketMode:
      (searchParams.get("bucketMode")?.toUpperCase() as TransportBucketMode | undefined) ||
      undefined,
    waves: searchParams.get("waves") || undefined,
    busCapacities: searchParams.get("busCapacities") || undefined,
  });

  const issues: z.ZodIssue[] = [];

  let waves: number[] = [...DEFAULT_RETURN_WAVES];
  if (raw.waves) {
    const parsedWaves = parseWavesCsv(raw.waves);
    if (!parsedWaves) {
      issues.push({
        code: "custom",
        path: ["waves"],
        message: "must be 1..12 comma-separated minutes or HH:MM values",
      });
    } else {
      waves = parsedWaves;
    }
  }

  let busCapacities: number[] = [...DEFAULT_BUS_CAPACITIES];
  if (raw.busCapacities) {
    const parsedCaps = parseBusCapacitiesCsv(raw.busCapacities);
    if (!parsedCaps) {
      issues.push({
        code: "custom",
        path: ["busCapacities"],
        message: "must be 1..10 comma-separated integers between 1 and 120",
      });
    } else {
      busCapacities = parsedCaps;
    }
  }

  let date: string | null = null;
  let dayFilter: ScheduleDayOfWeek | "ALL" = raw.day ?? getRiyadhTodayDayOfWeek(true);
  let selectedDay: ScheduleDayOfWeek =
    dayFilter === "ALL" ? getRiyadhTodayDayOfWeek(true) : dayFilter;

  if (raw.mode === "DATE") {
    if (!raw.date) {
      issues.push({
        code: "custom",
        path: ["date"],
        message: "date (YYYY-MM-DD) is required when mode is DATE",
      });
    } else {
      const derived = parseRiyadhDateToDayOfWeek(raw.date);
      if (!derived) {
        issues.push({
          code: "custom",
          path: ["date"],
          message: "must be a valid calendar date in YYYY-MM-DD format",
        });
      } else {
        date = raw.date;
        dayFilter = derived;
        selectedDay = derived;
      }
    }
  }

  if (issues.length > 0) {
    throw new z.ZodError(issues);
  }

  return {
    termId: raw.termId ?? null,
    mode: raw.mode,
    dayFilter,
    selectedDay,
    date,
    building: raw.building || null,
    zoneId: raw.zoneId || null,
    bucketMode: raw.bucketMode,
    waves,
    busCapacities,
    hasWavesOverride: Boolean(raw.waves),
    hasBusCapacitiesOverride: Boolean(raw.busCapacities),
  };
}

export function formatWavesCsv(waves: readonly number[]): string {
  return waves.map((m) => formatMinuteTo24h(m)).join(", ");
}
