import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { conflict, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { toCategoryDto, updateCategorySchema } from "@/lib/server/complaints";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/complaint-categories/[id] — ADMIN only. */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;

  const existing = await prisma.complaintCategory.findUnique({ where: { id } });
  if (!existing) throw notFound("Category not found");

  const parsed = updateCategorySchema.parse(await readJson(req));
  const updated = await prisma.complaintCategory.update({
    where: { id },
    data: {
      ...(parsed.name !== undefined && { name: parsed.name }),
      ...(parsed.description !== undefined && { description: parsed.description }),
      ...(parsed.is_active !== undefined && { isActive: parsed.is_active }),
    },
  });

  return NextResponse.json(toCategoryDto(updated));
});

/** DELETE /api/complaint-categories/[id] — ADMIN only; refuses if tickets reference it. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;

  const existing = await prisma.complaintCategory.findUnique({
    where: { id },
    include: { _count: { select: { complaints: true } } },
  });
  if (!existing) throw notFound("Category not found");

  if (existing._count.complaints > 0) {
    throw conflict("Category is in use by existing tickets. Deactivate it instead.");
  }

  await prisma.complaintCategory.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
