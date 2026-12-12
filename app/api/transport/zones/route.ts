import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson } from "@/lib/server/http";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { createTransportZoneSchema } from "@/lib/schedule/transport-config-validation";
import { ensureDefaultTransportSetup, toTransportZoneDto } from "@/lib/server/transport-config";

/** GET /api/transport/zones — List transport zones (ADMIN & STAFF). */
export const GET = handle(async () => {
  await requireAnyScope("transport:read", "transport:manage");
  const setup = await ensureDefaultTransportSetup();
  return NextResponse.json(
    { zones: setup.zones.map(toTransportZoneDto) },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** POST /api/transport/zones — Create a new transport zone (ADMIN only). */
export const POST = handle(async (req: Request) => {
  await requireScope("transport:manage");
  await ensureDefaultTransportSetup();
  const input = createTransportZoneSchema.parse(await readJson(req));

  const created = await prisma.$transaction(async (tx) => {
    if (input.isDefaultFallback) {
      await tx.transportZone.updateMany({
        where: { isDefaultFallback: true },
        data: { isDefaultFallback: false },
      });
    }
    return tx.transportZone.create({
      data: {
        code: input.code,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        buildingAliases: input.buildingAliases,
        isDefaultFallback: input.isDefaultFallback,
        sortOrder: input.sortOrder,
      },
    });
  });

  return NextResponse.json({ zone: toTransportZoneDto(created) }, { status: 201 });
});
