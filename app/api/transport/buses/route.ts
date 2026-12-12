import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson } from "@/lib/server/http";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { createTransportBusSchema } from "@/lib/schedule/transport-config-validation";
import { ensureDefaultTransportSetup, toTransportBusDto } from "@/lib/server/transport-config";

/** GET /api/transport/buses — List fleet buses (ADMIN & STAFF). */
export const GET = handle(async () => {
  await requireAnyScope("transport:read", "transport:manage");
  const setup = await ensureDefaultTransportSetup();
  return NextResponse.json(
    { buses: setup.buses.map(toTransportBusDto) },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** POST /api/transport/buses — Create a new bus in the fleet (ADMIN only). */
export const POST = handle(async (req: Request) => {
  await requireScope("transport:manage");
  await ensureDefaultTransportSetup();
  const input = createTransportBusSchema.parse(await readJson(req));

  const created = await prisma.transportBus.create({
    data: {
      name: input.name,
      plateNumber: input.plateNumber ?? null,
      capacity: input.capacity,
      driverName: input.driverName ?? null,
      driverPhone: input.driverPhone ?? null,
      color: input.color ?? null,
      notes: input.notes ?? null,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    },
  });

  return NextResponse.json({ bus: toTransportBusDto(created) }, { status: 201 });
});
