import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { respondCampaignSchema } from "../../_lib";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/travel-campaigns/[id]/respond
 * Student declares TRAVELING or NOT_TRAVELING (with optional note) for an active open campaign.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireRole("STUDENT");
  const { id } = await params;

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    select: { userId: true },
  });
  if (!student) {
    throw forbidden("Student profile not found");
  }

  const body = respondCampaignSchema.parse(await readJson(req));

  const campaign = await prisma.travelCampaign.findUnique({ where: { id } });
  if (!campaign) {
    throw notFound("Travel campaign not found");
  }
  if (!campaign.isActive) {
    throw badRequest("This travel census campaign is closed");
  }
  if (campaign.deadline && campaign.deadline.getTime() < Date.now()) {
    throw badRequest("The deadline for this travel census campaign has passed");
  }

  const cleanNote = body.note?.trim() ? body.note.trim() : null;

  const saved = await prisma.travelCampaignResponse.upsert({
    where: {
      campaignId_studentId: {
        campaignId: id,
        studentId: session.user.id,
      },
    },
    create: {
      campaignId: id,
      studentId: session.user.id,
      status: body.status,
      note: body.status === "NOT_TRAVELING" ? cleanNote : null,
    },
    update: {
      status: body.status,
      note: body.status === "NOT_TRAVELING" ? cleanNote : null,
      ...(body.status === "NOT_TRAVELING" ? { linkedRequestId: null } : {}),
    },
  });

  return NextResponse.json({
    ok: true,
    campaignId: id,
    status: saved.status,
    note: saved.note,
    linkedRequestId: saved.linkedRequestId,
    updatedAt: saved.updatedAt.toISOString(),
  });
});
