import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/schedules/overrides/[id] — delete a campus day override (`Ta'liq Dirosah`).
 * ADMIN & STAFF only.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;

  const existing = await prisma.campusDayOverride.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw notFound("Campus override not found");
  }

  await prisma.campusDayOverride.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
});
