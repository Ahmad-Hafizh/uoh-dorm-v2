import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { updateTransportBusSchema } from "@/lib/schedule/transport-config-validation";
import { toTransportBusDto } from "@/lib/server/transport-config";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/transport/buses/[id] — Update a bus record (ADMIN only). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;
  const input = updateTransportBusSchema.parse(await readJson(req));

  const existing = await prisma.transportBus.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound("Transport bus not found");

  const updated = await prisma.transportBus.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.plateNumber !== undefined ? { plateNumber: input.plateNumber } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.driverName !== undefined ? { driverName: input.driverName } : {}),
      ...(input.driverPhone !== undefined ? { driverPhone: input.driverPhone } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  return NextResponse.json({ bus: toTransportBusDto(updated) });
});

/** DELETE /api/transport/buses/[id] — Delete a bus record (ADMIN only). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;

  const existing = await prisma.transportBus.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound("Transport bus not found");

  await prisma.transportBus.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
