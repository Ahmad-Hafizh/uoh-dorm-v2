import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, handle, requireRole } from "@/lib/server/http";
import { ALL_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_RETURN_WAVES,
  getRiyadhTodayDayOfWeek,
  parseWavesCsv,
} from "@/lib/schedule/analytics-validation";
import {
  TRANSPORT_TRIP_DIRECTIONS,
  type TransportTripDirectionValue,
} from "@/lib/schedule/transport-config-validation";
import { buildAutoSuggestedTrips } from "@/lib/schedule/transport-auto-suggest";
import { getTransportAnalytics } from "@/lib/server/transport-analytics";
import {
  ensureDefaultTransportSetup,
  toTransportBusDto,
  toTransportZoneDto,
} from "@/lib/server/transport-config";

const autoSuggestQuerySchema = z.object({
  termId: z.string().trim().min(1).max(128).optional(),
  day: z.enum(ALL_DAYS).optional(),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS).default("RETURN"),
  waves: z.string().trim().optional(),
});

/**
 * GET /api/transport/trips/auto-suggest — Deterministic bus-to-zone allocation suggestions
 * for a given weekday and direction based on active student schedules and active fleet.
 * ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");
  const { searchParams } = new URL(req.url);

  const raw = autoSuggestQuerySchema.parse({
    termId: searchParams.get("termId") || undefined,
    day: (searchParams.get("day")?.toUpperCase() as ScheduleDayOfWeek | undefined) || undefined,
    direction:
      (searchParams.get("direction")?.toUpperCase() as TransportTripDirectionValue | undefined) ||
      undefined,
    waves: searchParams.get("waves") || undefined,
  });

  const day: ScheduleDayOfWeek = raw.day ?? getRiyadhTodayDayOfWeek(true);
  const direction: TransportTripDirectionValue = raw.direction;

  let customWaves: number[] | null = null;
  if (raw.waves) {
    customWaves = parseWavesCsv(raw.waves);
    if (!customWaves) {
      throw badRequest("waves must be 1..12 comma-separated minutes or HH:MM values");
    }
  }

  const [analytics, setup] = await Promise.all([
    getTransportAnalytics({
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
    }),
    ensureDefaultTransportSetup(),
  ]);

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
      day,
      direction,
      mode: setup.config.activeMode,
      waves: direction === "RETURN" ? analytics.filters.waves : analytics.filters.outboundTrips,
      afterLastWaveCount,
      suggestions,
      buses: setup.buses.map(toTransportBusDto),
      zones: setup.zones.map(toTransportZoneDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
