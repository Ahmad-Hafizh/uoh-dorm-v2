import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson } from "@/lib/server/http";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { createTransportTripSchema } from "@/lib/schedule/transport-config-validation";
import {
  ensureDefaultTransportSetup,
  toTransportTripDto,
  transportTripInclude,
} from "@/lib/server/transport-config";

/** GET /api/transport/trips — List configured trips with assignments (ADMIN & STAFF). */
export const GET = handle(async () => {
  await requireAnyScope("transport:read", "transport:manage");
  const setup = await ensureDefaultTransportSetup();
  return NextResponse.json(
    { trips: setup.trips.map(toTransportTripDto) },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * POST /api/transport/trips — Create a new trip and its bus/zone assignments atomically (ADMIN only).
 */
export const POST = handle(async (req: Request) => {
  await requireScope("transport:manage");
  await ensureDefaultTransportSetup();
  const input = createTransportTripSchema.parse(await readJson(req));

  let specificDateUtc: Date | null = null;
  if (input.specificDate) {
    const range = getRiyadhDateRange(input.specificDate);
    if (!range) throw badRequest("specificDate must be a valid YYYY-MM-DD calendar date");
    specificDateUtc = range.dateOnlyUtc;
  }

  const created = await prisma.$transaction(async (tx) => {
    const assignments = input.assignments ?? [];
    if (assignments.length > 0) {
      const busIds = [...new Set(assignments.map((a) => a.busId))];
      const foundBuses = await tx.transportBus.count({ where: { id: { in: busIds } } });
      if (foundBuses !== busIds.length) {
        throw badRequest("One or more referenced busId records do not exist");
      }

      const zoneIds = [
        ...new Set(assignments.map((a) => a.zoneId).filter((z): z is string => Boolean(z))),
      ];
      if (zoneIds.length > 0) {
        const foundZones = await tx.transportZone.count({ where: { id: { in: zoneIds } } });
        if (foundZones !== zoneIds.length) {
          throw badRequest("One or more referenced zoneId records do not exist");
        }
      }
    }

    return tx.transportTrip.create({
      data: {
        mode: input.mode,
        direction: input.direction,
        dayOfWeek: input.dayOfWeek ?? null,
        specificDate: specificDateUtc,
        departureMinute: input.departureMinute,
        labelEn: input.labelEn ?? null,
        labelAr: input.labelAr ?? null,
        waitingPointEn: input.waitingPointEn ?? null,
        waitingPointAr: input.waitingPointAr ?? null,
        notesEn: input.notesEn ?? null,
        notesAr: input.notesAr ?? null,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
        ...(assignments.length > 0
          ? {
              assignments: {
                create: assignments.map((a) => ({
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
  });

  return NextResponse.json({ trip: toTransportTripDto(created) }, { status: 201 });
});
