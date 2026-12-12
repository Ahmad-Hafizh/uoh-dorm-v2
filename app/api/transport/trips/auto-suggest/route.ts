import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { ALL_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_RETURN_WAVES,
  getRiyadhDateRange,
  getRiyadhTodayDayOfWeek,
  parseWavesCsv,
} from "@/lib/schedule/analytics-validation";
import {
  TRANSPORT_SCHEDULE_MODES,
  TRANSPORT_TRIP_DIRECTIONS,
  type TransportScheduleModeValue,
  type TransportTripDirectionValue,
} from "@/lib/schedule/transport-config-validation";
import { buildAutoSuggestedTrips } from "@/lib/schedule/transport-auto-suggest";
import { getTransportAnalytics } from "@/lib/server/transport-analytics";
import { getExamTransportAnalytics } from "@/lib/server/exams";
import {
  ensureDefaultTransportSetup,
  toTransportBusDto,
  toTransportZoneDto,
} from "@/lib/server/transport-config";

const autoSuggestQuerySchema = z.object({
  termId: z.string().trim().min(1).max(128).optional(),
  mode: z.enum(TRANSPORT_SCHEDULE_MODES).optional(),
  day: z.enum(ALL_DAYS).optional(),
  date: z.string().trim().optional(),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS).default("RETURN"),
  waves: z.string().trim().optional(),
});

/**
 * GET /api/transport/trips/auto-suggest — Deterministic bus-to-zone allocation suggestions
 * for REGULAR mode (`?day=SUNDAY..SATURDAY&direction=...&waves=...`) or EXAM mode
 * (`?mode=EXAM&date=YYYY-MM-DD&direction=OUTBOUND|RETURN`). ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);

  const raw = autoSuggestQuerySchema.parse({
    termId: searchParams.get("termId") || undefined,
    mode:
      (searchParams.get("mode")?.toUpperCase() as TransportScheduleModeValue | undefined) ||
      undefined,
    day: (searchParams.get("day")?.toUpperCase() as ScheduleDayOfWeek | undefined) || undefined,
    date: searchParams.get("date") || undefined,
    direction:
      (searchParams.get("direction")?.toUpperCase() as TransportTripDirectionValue | undefined) ||
      undefined,
    waves: searchParams.get("waves") || undefined,
  });

  const setup = await ensureDefaultTransportSetup();
  const effectiveMode: TransportScheduleModeValue = raw.mode ?? setup.config.activeMode;
  const direction: TransportTripDirectionValue = raw.direction;

  if (effectiveMode === "EXAM") {
    if (raw.date && !getRiyadhDateRange(raw.date)) {
      throw badRequest("date must be a valid YYYY-MM-DD calendar date");
    }

    const examAnalytics = await getExamTransportAnalytics({
      termId: raw.termId ?? null,
      date: raw.date ?? null,
    });

    const examBuckets =
      direction === "RETURN" ? examAnalytics.returnBuckets : examAnalytics.outboundBuckets;

    const suggestions = buildAutoSuggestedTrips({
      direction,
      buses: setup.buses.map((b) => ({
        id: b.id,
        name: b.name,
        capacity: b.capacity,
        isActive: b.isActive,
        sortOrder: b.sortOrder,
      })),
      zones: setup.zones.map((z) => ({
        id: z.id,
        code: z.code,
        nameEn: z.nameEn,
        nameAr: z.nameAr,
        isDefaultFallback: z.isDefaultFallback,
        sortOrder: z.sortOrder,
      })),
      buckets: examBuckets.map((b) => ({
        minute: b.minute,
        riderCount: b.riderCount,
        potentialEarlyReleaseCount: 0,
        zoneBreakdown: b.zoneBreakdown.map((z) => ({
          zoneId: z.zoneId,
          zoneCode: z.zoneCode,
          nameEn: z.nameEn,
          nameAr: z.nameAr,
          riderCount: z.riderCount,
          potentialEarlyReleaseCount: 0,
        })),
      })),
    });

    return NextResponse.json(
      {
        term: examAnalytics.term,
        mode: "EXAM" as const,
        date: examAnalytics.selectedDate,
        day: examAnalytics.selectedDayOfWeek,
        direction,
        waves: examBuckets.map((b) => b.minute),
        afterLastWaveCount: 0,
        suggestions,
        buses: setup.buses.map(toTransportBusDto),
        zones: setup.zones.map(toTransportZoneDto),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // REGULAR mode
  const day: ScheduleDayOfWeek = raw.day ?? getRiyadhTodayDayOfWeek(true);

  let customWaves: number[] | null = null;
  if (raw.waves) {
    customWaves = parseWavesCsv(raw.waves);
    if (!customWaves) {
      throw badRequest("waves must be 1..12 comma-separated minutes or HH:MM values");
    }
  }

  const analytics = await getTransportAnalytics({
    termId: raw.termId ?? null,
    mode: "WEEKLY",
    dayFilter: day,
    selectedDay: day,
    date: null,
    building: null,
    zoneId: null,
    bucketMode: "WAVE",
    waves: customWaves ?? [...DEFAULT_RETURN_WAVES],
    busCapacities: [...DEFAULT_BUS_CAPACITIES],
    hasWavesOverride: Boolean(customWaves && direction === "RETURN"),
    hasBusCapacitiesOverride: false,
  });

  const rawBuckets =
    direction === "RETURN" ? analytics.returnBuckets : analytics.outboundBuckets;
  const afterLastWaveCount =
    direction === "RETURN"
      ? rawBuckets
          .filter((b) => b.minute === null)
          .reduce((sum, b) => sum + b.riderCount, 0)
      : 0;

  const numericBuckets = rawBuckets
    .filter((b): b is typeof b & { minute: number } => b.minute !== null)
    .map((b) => ({
      minute: b.minute,
      riderCount: b.riderCount,
      potentialEarlyReleaseCount: b.potentialEarlyReleaseCount,
      zoneBreakdown: b.zoneBreakdown.map((z) => ({
        zoneId: z.zoneId,
        zoneCode: z.zoneCode,
        nameEn: z.nameEn,
        nameAr: z.nameAr,
        riderCount: z.riderCount,
        potentialEarlyReleaseCount: z.potentialEarlyReleaseCount,
      })),
    }));

  const suggestions = buildAutoSuggestedTrips({
    direction,
    buses: setup.buses.map((b) => ({
      id: b.id,
      name: b.name,
      capacity: b.capacity,
      isActive: b.isActive,
      sortOrder: b.sortOrder,
    })),
    zones: setup.zones.map((z) => ({
      id: z.id,
      code: z.code,
      nameEn: z.nameEn,
      nameAr: z.nameAr,
      isDefaultFallback: z.isDefaultFallback,
      sortOrder: z.sortOrder,
    })),
    buckets: numericBuckets,
  });

  return NextResponse.json(
    {
      term: analytics.term,
      mode: "REGULAR" as const,
      date: null,
      day,
      direction,
      waves: direction === "RETURN" ? analytics.filters.waves : analytics.filters.outboundTrips,
      afterLastWaveCount,
      suggestions,
      buses: setup.buses.map(toTransportBusDto),
      zones: setup.zones.map(toTransportZoneDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
