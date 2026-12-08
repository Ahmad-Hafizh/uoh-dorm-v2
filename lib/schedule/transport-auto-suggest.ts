import { formatMinuteTo24h, SAUDI_ACADEMIC_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import type { TransportTripDirectionValue } from "@/lib/schedule/transport-config-validation";

// ─── Day-Scoped Route Resolver (Pure, Client & Server Safe) ─────────────────

export interface DayScopedTripLike {
  direction: TransportTripDirectionValue;
  dayOfWeek?: ScheduleDayOfWeek | null;
  departureMinute: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface ResolvedDayTrips<T extends DayScopedTripLike> {
  trips: T[];
  isDayOverride: boolean;
}

/**
 * Resolves the active trips for a specific `(dayOfWeek, direction)`:
 * - If at least one active trip exists with `trip.dayOfWeek === dayOfWeek`, returns those
 *   day-specific trips (`isDayOverride: true`).
 * - Otherwise falls back to active trips with `trip.dayOfWeek == null` (`isDayOverride: false`).
 */
export function resolveTripsForDay<T extends DayScopedTripLike>(
  trips: readonly T[],
  dayOfWeek: ScheduleDayOfWeek,
  direction: TransportTripDirectionValue,
): ResolvedDayTrips<T> {
  const activeForDir = trips.filter(
    (t) => t.direction === direction && t.isActive !== false,
  );

  const sortTrips = (list: T[]) =>
    [...list].sort(
      (a, b) =>
        a.departureMinute - b.departureMinute ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );

  const daySpecific = activeForDir.filter((t) => t.dayOfWeek === dayOfWeek);
  if (daySpecific.length > 0) {
    return {
      trips: sortTrips(daySpecific),
      isDayOverride: true,
    };
  }

  const defaults = activeForDir.filter((t) => !t.dayOfWeek);
  return {
    trips: sortTrips(defaults),
    isDayOverride: false,
  };
}

/**
 * Returns the ordered list of weekdays that have at least one custom day-specific trip override
 * (optionally filtered by direction).
 */
export function getDaysWithCustomTrips(
  trips: readonly DayScopedTripLike[],
  direction?: TransportTripDirectionValue,
): ScheduleDayOfWeek[] {
  const set = new Set<ScheduleDayOfWeek>();
  for (const t of trips) {
    if (!t.dayOfWeek) continue;
    if (direction && t.direction !== direction) continue;
    set.add(t.dayOfWeek);
  }
  const ordered: ScheduleDayOfWeek[] = [...SAUDI_ACADEMIC_DAYS, "FRIDAY", "SATURDAY"];
  return ordered.filter((d) => set.has(d));
}

// ─── Deterministic Bus Auto-Suggest Engine ──────────────────────────────────

export type AutoSuggestRationaleCode =
  | "DEDICATED_BY_ZONE"
  | "COMBINED_EFFICIENT"
  | "SINGLE_ZONE"
  | "OVER_CAPACITY"
  | "NO_DEMAND";

export interface AutoSuggestBusInput {
  id: string;
  name: string;
  capacity: number;
  isActive?: boolean;
  sortOrder?: number;
}

export interface AutoSuggestZoneInput {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  isDefaultFallback?: boolean;
  sortOrder?: number;
}

export interface AutoSuggestZoneDemandInput {
  zoneId: string | null;
  zoneCode: string;
  nameEn: string;
  nameAr: string;
  riderCount: number;
  potentialEarlyReleaseCount?: number;
}

export interface AutoSuggestBucketInput {
  minute: number;
  riderCount: number;
  potentialEarlyReleaseCount?: number;
  zoneBreakdown: readonly AutoSuggestZoneDemandInput[];
}

export interface AutoSuggestedAssignment {
  busId: string;
  busName: string;
  capacity: number;
  zoneId: string | null;
  zoneCode: string | null;
  zoneNameEn: string | null;
  zoneNameAr: string | null;
  estimatedRiders: number;
}

export interface AutoSuggestedTripSuggestion {
  departureMinute: number;
  departureTime: string;
  riderCount: number;
  potentialEarlyReleaseCount: number;
  zoneBreakdown: AutoSuggestZoneDemandInput[];
  assignments: AutoSuggestedAssignment[];
  allocatedCapacity: number;
  loadPercent: number;
  overCapacity: boolean;
  unassignedRiders: number;
  rationaleCode: AutoSuggestRationaleCode;
}

export interface BuildAutoSuggestedTripsInput {
  direction: TransportTripDirectionValue;
  buses: readonly AutoSuggestBusInput[];
  zones: readonly AutoSuggestZoneInput[];
  buckets: readonly AutoSuggestBucketInput[];
}

const COMFORTABLE_LOAD_RATIO = 0.85;

/**
 * Picks the single best bus from `available` (already sorted capacity desc) for `needed` riders:
 * 1. Smallest bus that fits comfortably (`needed / capacity <= 0.85`).
 * 2. Otherwise smallest bus that fits (`capacity >= needed`).
 * 3. Otherwise `null` (needs multiple buses).
 */
function pickSingleFittingBus(
  needed: number,
  available: readonly AutoSuggestBusInput[],
): AutoSuggestBusInput | null {
  let smallestComfortable: AutoSuggestBusInput | null = null;
  let smallestTight: AutoSuggestBusInput | null = null;

  for (const bus of available) {
    if (bus.capacity < needed) continue;
    if (needed / bus.capacity <= COMFORTABLE_LOAD_RATIO) {
      if (!smallestComfortable || bus.capacity < smallestComfortable.capacity) {
        smallestComfortable = bus;
      }
    } else if (!smallestTight || bus.capacity < smallestTight.capacity) {
      smallestTight = bus;
    }
  }

  return smallestComfortable ?? smallestTight;
}

/**
 * Deterministic bus-to-zone auto-allocation engine:
 * - Avoids redundant multi-campus detours by dedicating buses per zone whenever total demand
 *   needs >= 2 buses or exceeds 85% of a single bus's capacity.
 * - Combines quiet multi-zone trips onto 1 smallest comfortably fitting bus (`zoneId: null`)
 *   when total riders <= 85% of that bus (or only 1 bus exists).
 * - Never assigns the same `busId` twice within the same departure bucket.
 */
export function buildAutoSuggestedTrips(
  input: BuildAutoSuggestedTripsInput,
): AutoSuggestedTripSuggestion[] {
  const activeFleet = [...input.buses]
    .filter((b) => b.isActive !== false && b.capacity > 0)
    .sort((a, b) => b.capacity - a.capacity || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const zoneById = new Map(input.zones.map((z) => [z.id, z]));
  const sortedBuckets = [...input.buckets].sort((a, b) => a.minute - b.minute);

  return sortedBuckets.map((bucket) => {
    const departureTime = formatMinuteTo24h(bucket.minute);
    const totalRiders = Math.max(0, Math.floor(bucket.riderCount));
    const potentialEarlyReleaseCount = Math.max(
      0,
      Math.floor(bucket.potentialEarlyReleaseCount ?? 0),
    );
    const zoneBreakdownCopy = bucket.zoneBreakdown.map((z) => ({ ...z }));

    if (totalRiders === 0) {
      return {
        departureMinute: bucket.minute,
        departureTime,
        riderCount: 0,
        potentialEarlyReleaseCount,
        zoneBreakdown: zoneBreakdownCopy,
        assignments: [],
        allocatedCapacity: 0,
        loadPercent: 0,
        overCapacity: false,
        unassignedRiders: 0,
        rationaleCode: "NO_DEMAND" as const,
      };
    }

    const activeZones = zoneBreakdownCopy
      .filter((z) => z.riderCount > 0)
      .sort((a, b) => b.riderCount - a.riderCount);

    // Fallback synthetic single zone entry if riderCount > 0 but zoneBreakdown was empty
    const effectiveZones: AutoSuggestZoneDemandInput[] =
      activeZones.length > 0
        ? activeZones
        : [
            {
              zoneId: null,
              zoneCode: "ALL",
              nameEn: "All Zones",
              nameAr: "جميع المناطق",
              riderCount: totalRiders,
            },
          ];

    const available = [...activeFleet];
    const usedBusIds = new Set<string>();
    const assignments: AutoSuggestedAssignment[] = [];

    const takeBus = (
      bus: AutoSuggestBusInput,
      zone: AutoSuggestZoneDemandInput | null,
      estimatedRiders: number,
    ) => {
      if (usedBusIds.has(bus.id)) return;
      usedBusIds.add(bus.id);
      const idx = available.findIndex((b) => b.id === bus.id);
      if (idx >= 0) available.splice(idx, 1);

      const zoneMeta = zone?.zoneId ? zoneById.get(zone.zoneId) : null;
      assignments.push({
        busId: bus.id,
        busName: bus.name,
        capacity: bus.capacity,
        zoneId: zone?.zoneId ?? null,
        zoneCode: zone ? (zoneMeta?.code ?? zone.zoneCode) : null,
        zoneNameEn: zone ? (zoneMeta?.nameEn ?? zone.nameEn) : null,
        zoneNameAr: zone ? (zoneMeta?.nameAr ?? zone.nameAr) : null,
        estimatedRiders,
      });
    };

    let unassignedRiders = 0;
    let rationaleCode: AutoSuggestRationaleCode;

    if (effectiveZones.length === 1) {
      // Single active zone: assign buses directly to that zone (never generic All Zones unless zoneId is null)
      const soloZone = effectiveZones[0];
      let remaining = totalRiders;
      while (remaining > 0 && available.length > 0) {
        const fit = pickSingleFittingBus(remaining, available);
        const chosen = fit ?? available[0];
        const seatsUsed = Math.min(remaining, chosen.capacity);
        takeBus(chosen, soloZone, seatsUsed);
        remaining -= seatsUsed;
      }
      unassignedRiders = Math.max(0, remaining);
      rationaleCode = unassignedRiders > 0 ? "OVER_CAPACITY" : "SINGLE_ZONE";
    } else {
      // >= 2 active zones: check if 1 bus can comfortably serve all zones combined
      const smallestCombinedFit = [...available]
        .filter((b) => b.capacity >= totalRiders)
        .sort((a, b) => a.capacity - b.capacity || (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0] ?? null;

      const canCombineComfortably =
        smallestCombinedFit !== null &&
        (totalRiders / smallestCombinedFit.capacity <= COMFORTABLE_LOAD_RATIO ||
          available.length === 1);

      if (canCombineComfortably && smallestCombinedFit) {
        takeBus(smallestCombinedFit, null, totalRiders);
        unassignedRiders = 0;
        rationaleCode = "COMBINED_EFFICIENT";
      } else {
        // Dedicated bus allocation per zone, largest zone first
        const remainingByZone = effectiveZones.map((z) => ({
          zone: z,
          remaining: z.riderCount,
        }));

        // Pass 1: greedy dedicated allocation per zone
        for (const item of remainingByZone) {
          while (item.remaining > 0 && available.length > 0) {
            // If only 1 bus remains AND multiple zones still have riders that fit together in it,
            // leave them for the combined-remainder pass below
            const otherPendingZones = remainingByZone.filter(
              (other) => other !== item && other.remaining > 0,
            );
            if (available.length === 1 && otherPendingZones.length > 0) {
              const totalRemainingAll = remainingByZone.reduce((s, r) => s + r.remaining, 0);
              if (totalRemainingAll <= available[0].capacity) {
                break;
              }
            }

            const fit = pickSingleFittingBus(item.remaining, available);
            const chosen = fit ?? available[0];
            const seatsUsed = Math.min(item.remaining, chosen.capacity);
            takeBus(chosen, item.zone, seatsUsed);
            item.remaining -= seatsUsed;
          }
        }

        // Pass 2: combine any small multi-zone leftovers onto remaining bus(es) as All Zones
        let totalLeftover = remainingByZone.reduce((s, r) => s + r.remaining, 0);
        while (totalLeftover > 0 && available.length > 0) {
          const pendingZones = remainingByZone.filter((r) => r.remaining > 0);
          const fit = pickSingleFittingBus(totalLeftover, available);
          const chosen = fit ?? available[0];
          const seatsUsed = Math.min(totalLeftover, chosen.capacity);
          const targetZone = pendingZones.length === 1 ? pendingZones[0].zone : null;
          takeBus(chosen, targetZone, seatsUsed);

          // Deduct allocated riders across pending zones
          let toDeduct = seatsUsed;
          for (const pz of pendingZones) {
            if (toDeduct <= 0) break;
            const take = Math.min(pz.remaining, toDeduct);
            pz.remaining -= take;
            toDeduct -= take;
          }
          totalLeftover = remainingByZone.reduce((s, r) => s + r.remaining, 0);
        }

        unassignedRiders = totalLeftover;
        rationaleCode = unassignedRiders > 0 ? "OVER_CAPACITY" : "DEDICATED_BY_ZONE";
      }
    }

    const allocatedCapacity = assignments.reduce((sum, a) => sum + a.capacity, 0);
    const loadPercent =
      allocatedCapacity > 0 ? Math.round((totalRiders / allocatedCapacity) * 100) : 100;
    const overCapacity = unassignedRiders > 0 || totalRiders > allocatedCapacity;

    return {
      departureMinute: bucket.minute,
      departureTime,
      riderCount: totalRiders,
      potentialEarlyReleaseCount,
      zoneBreakdown: zoneBreakdownCopy,
      assignments,
      allocatedCapacity,
      loadPercent,
      overCapacity,
      unassignedRiders,
      rationaleCode,
    };
  });
}
