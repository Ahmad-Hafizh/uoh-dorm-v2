import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import { canManageTravelCampaigns } from "@/lib/server/documents-rbac";
import { parseOptionalDeadline, updateCampaignSchema } from "../_lib";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/travel-campaigns/[id]
 * Staff/Admin updates campaign details, deadline, or active status.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  if (!canManageTravelCampaigns(session.user)) {
    throw forbidden("Only staff or administrators can update travel campaigns");
  }

  const { id } = await params;
  const existing = await prisma.travelCampaign.findUnique({ where: { id } });
  if (!existing) throw notFound("Travel campaign not found");

  const parsed = updateCampaignSchema.parse(await readJson(req));
  const deadline = parseOptionalDeadline(parsed.deadline);

  const updated = await prisma.travelCampaign.update({
    where: { id },
    data: {
      ...(parsed.titleEn !== undefined ? { titleEn: parsed.titleEn } : {}),
      ...(parsed.titleAr !== undefined ? { titleAr: parsed.titleAr } : {}),
      ...(parsed.descriptionEn !== undefined
        ? { descriptionEn: parsed.descriptionEn || null }
        : {}),
      ...(parsed.descriptionAr !== undefined
        ? { descriptionAr: parsed.descriptionAr || null }
        : {}),
      ...(deadline !== undefined ? { deadline } : {}),
      ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
    },
  });

  return NextResponse.json({
    id: updated.id,
    titleEn: updated.titleEn,
    titleAr: updated.titleAr,
    descriptionEn: updated.descriptionEn,
    descriptionAr: updated.descriptionAr,
    deadline: updated.deadline ? updated.deadline.toISOString() : null,
    isActive: updated.isActive,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  });
});

/**
 * DELETE /api/travel-campaigns/[id]
 * Admin-only deletion of a travel campaign (cascades responses).
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    throw forbidden("Only administrators can delete travel campaigns");
  }

  const { id } = await params;
  const existing = await prisma.travelCampaign.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound("Travel campaign not found");

  await prisma.travelCampaign.delete({ where: { id } });
  return NextResponse.json({ ok: true, id });
});
