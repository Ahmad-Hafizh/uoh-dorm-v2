import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { ALL_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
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

const resetRegularQuerySchema = z.object({
  mode: z.literal("REGULAR"),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS),
  dayOfWeek: z.enum(ALL_DAYS),
});

const resetExamQuerySchema = z.object({
  mode: z.literal("EXAM"),
  direction: z.enum(TRANSPORT_TRIP_DIRECTIONS),
  specificDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD"),
});

/**
 * POST /api/transport/trips/apply-day-schedule — Atomically replace trips and bus/zone
 * assignments for:
 * - `mode: "REGULAR"`: scoped by `dayOfWeek` (`SUNDAY..SATURDAY` or `null` for Default All Days)
 * - `mode: "EXAM"`: scoped by `specificDate` (`YYYY-MM-DD` or `null` for Default Exam)
 * ADMIN only.
 */
export const POST = handle(async (req: Request) => {
  await requireScope("transport:manage");
  await ensureDefaultTransportSetup();
  const input = applyDayScheduleSchema.parse(await readJson(req));

  let specificDateUtc: Date | null = null;
  if (input.mode === "EXAM" && input.specificDate) {
    const range = getRiyadhDateRange(input.specificDate);
    if (!range) throw badRequest("specificDate must be a valid YYYY-MM-DD calendar date");
    specificDateUtc = range.dateOnlyUtc;
  }

  const targetDayOfWeek = input.mode === "REGULAR" ? (input.dayOfWeek ?? null) : null;
  const targetSpecificDate = input.mode === "EXAM" ? specificDateUtc : null;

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
      where:
        input.mode === "EXAM"
          ? {
              mode: "EXAM",
              direction: input.direction,
              specificDate: targetSpecificDate,
            }
          : {
              mode: "REGULAR",
              direction: input.direction,
              dayOfWeek: targetDayOfWeek,
            },
    });

    const results = [];
    for (let i = 0; i < input.trips.length; i++) {
      const tripSpec = input.trips[i];
      const created = await tx.transportTrip.create({
        data: {
          mode: input.mode,
          direction: input.direction,
          dayOfWeek: targetDayOfWeek,
          specificDate: targetSpecificDate,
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
 * DELETE /api/transport/trips/apply-day-schedule —
 * - REGULAR: `?mode=REGULAR&direction=...&dayOfWeek=SUNDAY..SATURDAY` (resets weekday override to Default)
 * - EXAM: `?mode=EXAM&direction=...&specificDate=YYYY-MM-DD` (resets exam date override to Default Exam)
 * Refuses missing scope so Default trips are never accidentally wiped. ADMIN only.
 */
export const DELETE = handle(async (req: Request) => {
  await requireScope("transport:manage");
  const { searchParams } = new URL(req.url);

  const rawMode = (searchParams.get("mode")?.toUpperCase() ?? "") as TransportScheduleModeValue;
  if (!TRANSPORT_SCHEDULE_MODES.includes(rawMode)) {
    throw badRequest("mode must be REGULAR or EXAM");
  }

  if (rawMode === "EXAM") {
    const rawDate = searchParams.get("specificDate")?.trim() ?? "";
    if (!rawDate) {
      throw badRequest("specificDate is required to reset an exam date schedule override");
    }
    const parsed = resetExamQuerySchema.parse({
      mode: "EXAM",
      direction: searchParams.get("direction")?.toUpperCase() as
        | TransportTripDirectionValue
        | undefined,
      specificDate: rawDate,
    });
    const range = getRiyadhDateRange(parsed.specificDate);
    if (!range) throw badRequest("specificDate must be a valid YYYY-MM-DD calendar date");

    const deleted = await prisma.transportTrip.deleteMany({
      where: {
        mode: "EXAM",
        direction: parsed.direction,
        specificDate: range.dateOnlyUtc,
      },
    });

    return NextResponse.json({
      ok: true,
      deletedCount: deleted.count,
    });
  }

  const rawDay = searchParams.get("dayOfWeek")?.toUpperCase() ?? "";
  if (!rawDay) {
    throw badRequest("dayOfWeek is required to reset a day-specific schedule override");
  }

  const parsed = resetRegularQuerySchema.parse({
    mode: "REGULAR",
    direction: searchParams.get("direction")?.toUpperCase() as
      | TransportTripDirectionValue
      | undefined,
    dayOfWeek: rawDay as ScheduleDayOfWeek,
  });

  const deleted = await prisma.transportTrip.deleteMany({
    where: {
      mode: "REGULAR",
      direction: parsed.direction,
      dayOfWeek: parsed.dayOfWeek,
    },
  });

  return NextResponse.json({
    ok: true,
    deletedCount: deleted.count,
  });
});
