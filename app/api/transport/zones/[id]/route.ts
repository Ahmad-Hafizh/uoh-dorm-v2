import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { conflict, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { updateTransportZoneSchema } from "@/lib/schedule/transport-config-validation";
import { toTransportZoneDto } from "@/lib/server/transport-config";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/transport/zones/[id] — Update a transport zone (aliases, names, sortOrder, or atomic
 * `isDefaultFallback` switch). ADMIN only.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;
  const input = updateTransportZoneSchema.parse(await readJson(req));

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.transportZone.findUnique({ where: { id } });
    if (!existing) throw notFound("Transport zone not found");

    // Prevent disabling the sole fallback zone without selecting another fallback
    if (input.isDefaultFallback === false && existing.isDefaultFallback) {
      const otherFallbackCount = await tx.transportZone.count({
        where: { id: { not: id }, isDefaultFallback: true },
      });
      if (otherFallbackCount === 0) {
        throw conflict("Another zone must be designated as default fallback first");
      }
    }

    if (input.isDefaultFallback === true) {
      await tx.transportZone.updateMany({
        where: { id: { not: id }, isDefaultFallback: true },
        data: { isDefaultFallback: false },
      });
    }

    return tx.transportZone.update({
      where: { id },
      data: {
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
        ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
        ...(input.buildingAliases !== undefined ? { buildingAliases: input.buildingAliases } : {}),
        ...(input.isDefaultFallback !== undefined
          ? { isDefaultFallback: input.isDefaultFallback }
          : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
  });

  return NextResponse.json({ zone: toTransportZoneDto(updated) });
});

/**
 * DELETE /api/transport/zones/[id] — Delete a transport zone.
 * Rejects 409 if only 1 zone remains or if the target is the sole default fallback zone. ADMIN only.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.transportZone.findUnique({ where: { id } });
    if (!existing) throw notFound("Transport zone not found");

    const totalZones = await tx.transportZone.count();
    if (totalZones <= 1) {
      throw conflict("Cannot delete the last remaining transport zone");
    }

    if (existing.isDefaultFallback) {
      const otherFallbackCount = await tx.transportZone.count({
        where: { id: { not: id }, isDefaultFallback: true },
      });
      if (otherFallbackCount === 0) {
        throw conflict("Cannot delete the default fallback zone; assign another fallback first");
      }
    }

    await tx.transportZone.delete({ where: { id } });
  });

  return NextResponse.json({ ok: true });
});
