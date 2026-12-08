import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireRole } from "@/lib/server/http";
import { ALL_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  applyDayScheduleSchema,
  TRANSPORT_SCHEDULE_MODES,
  TRANSPORT_TRIP_DIRECTIONS,
  type TransportScheduleModeValue,
  type TransportTripDirectionValue,
} from "@/lib/schedule/transport-config-validation";
import {
  ensureDefaultTransportSetup,
  toTransportTripDto,
  transportTripInclude,
} from "@/lib/server/transport-config";

const resetDayScheduleQuerySchema = z.object({
  mode: z.enum(TRANSPORT_SCHEDULE_MODES),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS),
  dayOfWeek: z.enum(ALL_DAYS),
});

/**
 * POST /api/transport/trips/apply-day-schedule — Atomically replace trips and bus/zone
 * assignments for a specific `(mode, direction, dayOfWeek)` scope (or Default when `dayOfWeek: null`).
 * ADMIN only.
 */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  await ensureDefaultTransportSetup();
  const input = applyDayScheduleSchema.parse(await readJson(req));

  const createdTrips = await prisma.$transaction(async (tx) => {
    const busIds = [
      ...new Set(input.trips.flatMap((t) => t.assignments.map((a) => a.busId))),
    ];
    if (busIds.length > 0) {
      const foundBuses = await tx.transportBus.count({ where: { id: { in: busIds } } });
      if (foundBuses !== busIds.length) {
        throw badRequest("One or more referenced busId records do not exist");
      }
    }

    const zoneIds = [
      ...new Set(
        input.trips
          .flatMap((t) => t.assignments.map((a) => a.zoneId))
          .filter((z): z is string => Boolean(z)),
      ),
    ];
    if (zoneIds.length > 0) {
      const foundZones = await tx.transportZone.count({ where: { id: { in: zoneIds } } });
      if (foundZones !== zoneIds.length) {
        throw badRequest("One or more referenced zoneId records do not exist");
      }
    }

    await tx.transportTrip.deleteMany({
      where: {
        mode: input.mode,
        direction: input.direction,
        dayOfWeek: input.dayOfWeek,
      },
    });

    const results = [];
    for (let i = 0; i < input.trips.length; i++) {
      const tripSpec = input.trips[i];
      const created = await tx.transportTrip.create({
        data: {
          mode: input.mode,
          direction: input.direction,
          dayOfWeek: input.dayOfWeek,
          departureMinute: tripSpec.departureMinute,
          labelEn: tripSpec.labelEn ?? null,
          labelAr: tripSpec.labelAr ?? null,
          waitingPointEn: tripSpec.waitingPointEn ?? null,
          waitingPointAr: tripSpec.waitingPointAr ?? null,
          notesEn: tripSpec.notesEn ?? null,
          notesAr: tripSpec.notesAr ?? null,
          isActive: tripSpec.isActive,
          sortOrder: tripSpec.sortOrder ?? i,
          ...(tripSpec.assignments.length > 0
            ? {
                assignments: {
                  create: tripSpec.assignments.map((a) => ({
                    busId: a.busId,
                    zoneId: a.zoneId ?? null,
                    waitingPointEn: a.waitingPointEn ?? null,
                    waitingPointAr: a.waitingPointAr ?? null,
                    notes: a.notes ?? null,
                  })),
                },
              }
            : {}),
        },
        include: transportTripInclude,
      });
      results.push(created);
    }

    return results;
  });

  return NextResponse.json({
    ok: true,
    trips: createdTrips.map(toTransportTripDto),
  });
});

/**
 * DELETE /api/transport/trips/apply-day-schedule?mode=...&direction=...&dayOfWeek=... —
 * Delete day-specific override trips so that weekday reverts to Default (All Days).
 * Refuses missing/null `dayOfWeek` so Default trips are never accidentally wiped. ADMIN only.
 */
export const DELETE = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { searchParams } = new URL(req.url);

  const rawDay = searchParams.get("dayOfWeek")?.toUpperCase() ?? "";
  if (!rawDay) {
    throw badRequest("dayOfWeek is required to reset a day-specific schedule override");
  }

  const parsed = resetDayScheduleQuerySchema.parse({
    mode: searchParams.get("mode")?.toUpperCase() as TransportScheduleModeValue | undefined,
    direction: searchParams.get("direction")?.toUpperCase() as
      | TransportTripDirectionValue
      | undefined,
    dayOfWeek: rawDay as ScheduleDayOfWeek,
  });

  const deleted = await prisma.transportTrip.deleteMany({
    where: {
      mode: parsed.mode,
      direction: parsed.direction,
      dayOfWeek: parsed.dayOfWeek,
    },
  });

  return NextResponse.json({
    ok: true,
    deletedCount: deleted.count,
  });
});
