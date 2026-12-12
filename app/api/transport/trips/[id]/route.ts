import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { updateTransportTripSchema } from "@/lib/schedule/transport-config-validation";
import { toTransportTripDto, transportTripInclude } from "@/lib/server/transport-config";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/transport/trips/[id] — Update trip details and atomically replace its assignments
 * when `assignments` is provided. ADMIN only.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;
  const input = updateTransportTripSchema.parse(await readJson(req));

  let specificDateData: { specificDate: Date | null } | Record<string, never> = {};
  if (input.specificDate !== undefined) {
    if (input.specificDate === null) {
      specificDateData = { specificDate: null };
    } else {
      const range = getRiyadhDateRange(input.specificDate);
      if (!range) throw badRequest("specificDate must be a valid YYYY-MM-DD calendar date");
      specificDateData = { specificDate: range.dateOnlyUtc };
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.transportTrip.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw notFound("Transport trip not found");

    if (input.assignments !== undefined) {
      const busIds = [...new Set(input.assignments.map((a) => a.busId))];
      if (busIds.length > 0) {
        const foundBuses = await tx.transportBus.count({ where: { id: { in: busIds } } });
        if (foundBuses !== busIds.length) {
          throw badRequest("One or more referenced busId records do not exist");
        }
      }

      const zoneIds = [
        ...new Set(input.assignments.map((a) => a.zoneId).filter((z): z is string => Boolean(z))),
      ];
      if (zoneIds.length > 0) {
        const foundZones = await tx.transportZone.count({ where: { id: { in: zoneIds } } });
        if (foundZones !== zoneIds.length) {
          throw badRequest("One or more referenced zoneId records do not exist");
        }
      }

      await tx.transportTripAssignment.deleteMany({ where: { tripId: id } });
      if (input.assignments.length > 0) {
        await tx.transportTripAssignment.createMany({
          data: input.assignments.map((a) => ({
            tripId: id,
            busId: a.busId,
            zoneId: a.zoneId ?? null,
            waitingPointEn: a.waitingPointEn ?? null,
            waitingPointAr: a.waitingPointAr ?? null,
            notes: a.notes ?? null,
          })),
        });
      }
    }

    return tx.transportTrip.update({
      where: { id },
      data: {
        ...(input.mode !== undefined ? { mode: input.mode } : {}),
        ...(input.direction !== undefined ? { direction: input.direction } : {}),
        ...(input.dayOfWeek !== undefined ? { dayOfWeek: input.dayOfWeek } : {}),
        ...specificDateData,
        ...(input.departureMinute !== undefined ? { departureMinute: input.departureMinute } : {}),
        ...(input.labelEn !== undefined ? { labelEn: input.labelEn } : {}),
        ...(input.labelAr !== undefined ? { labelAr: input.labelAr } : {}),
        ...(input.waitingPointEn !== undefined ? { waitingPointEn: input.waitingPointEn } : {}),
        ...(input.waitingPointAr !== undefined ? { waitingPointAr: input.waitingPointAr } : {}),
        ...(input.notesEn !== undefined ? { notesEn: input.notesEn } : {}),
        ...(input.notesAr !== undefined ? { notesAr: input.notesAr } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
      include: transportTripInclude,
    });
  });

  return NextResponse.json({ trip: toTransportTripDto(updated) });
});

/** DELETE /api/transport/trips/[id] — Delete a transport trip and cascade assignments (ADMIN only). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;

  const existing = await prisma.transportTrip.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound("Transport trip not found");

  await prisma.transportTrip.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
