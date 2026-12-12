import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, readJson, requireSession } from "@/lib/server/http";
import { canManageTravelCampaigns } from "@/lib/server/documents-rbac";
import { isStaffViewRequested } from "@/lib/server/rbac";
import {
  ACTIVE_STUDENT_WHERE,
  createCampaignSchema,
  parseOptionalDeadline,
} from "./_lib";

/**
 * GET /api/travel-campaigns
 * - Student: active campaigns with the student's own `myResponse` (if any).
 * - Staff/Admin: all campaigns ordered active-first, newest-first, with active-student census counts.
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff = isStaffViewRequested(req, session.user, ["travel:manage"]);

  if (!isStaff) {
    const campaigns = await prisma.travelCampaign.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      include: {
        responses: {
          where: { studentId: session.user.id },
          select: {
            status: true,
            note: true,
            linkedRequestId: true,
            updatedAt: true,
          },
        },
      },
    });

    return NextResponse.json(
      campaigns.map((c) => {
        const resp = c.responses[0] ?? null;
        return {
          id: c.id,
          titleEn: c.titleEn,
          titleAr: c.titleAr,
          descriptionEn: c.descriptionEn,
          descriptionAr: c.descriptionAr,
          deadline: c.deadline ? c.deadline.toISOString() : null,
          isActive: c.isActive,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          myResponse: resp
            ? {
                status: resp.status,
                note: resp.note,
                linkedRequestId: resp.linkedRequestId,
                updatedAt: resp.updatedAt.toISOString(),
              }
            : null,
        };
      }),
    );
  }

  const [activeStudents, campaigns] = await Promise.all([
    prisma.student.findMany({
      where: ACTIVE_STUDENT_WHERE,
      select: { userId: true },
    }),
    prisma.travelCampaign.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      include: {
        responses: {
          select: {
            studentId: true,
            status: true,
          },
        },
      },
    }),
  ]);

  const activeStudentIds = new Set(activeStudents.map((s) => s.userId));
  const totalActiveStudents = activeStudentIds.size;

  return NextResponse.json(
    campaigns.map((c) => {
      let travelingCount = 0;
      let notTravelingCount = 0;
      for (const r of c.responses) {
        if (!activeStudentIds.has(r.studentId)) continue;
        if (r.status === "TRAVELING") travelingCount += 1;
        else if (r.status === "NOT_TRAVELING") notTravelingCount += 1;
      }
      const noResponseCount = Math.max(
        0,
        totalActiveStudents - travelingCount - notTravelingCount,
      );

      return {
        id: c.id,
        titleEn: c.titleEn,
        titleAr: c.titleAr,
        descriptionEn: c.descriptionEn,
        descriptionAr: c.descriptionAr,
        deadline: c.deadline ? c.deadline.toISOString() : null,
        isActive: c.isActive,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        travelingCount,
        notTravelingCount,
        noResponseCount,
        totalActiveStudents,
      };
    }),
  );
});

/**
 * POST /api/travel-campaigns
 * Staff/Admin creates a new seasonal travel census campaign.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  if (!canManageTravelCampaigns(session.user)) {
    throw forbidden("Only staff or administrators can create travel campaigns");
  }

  const parsed = createCampaignSchema.parse(await readJson(req));
  const deadline = parseOptionalDeadline(parsed.deadline) ?? null;

  const created = await prisma.travelCampaign.create({
    data: {
      titleEn: parsed.titleEn,
      titleAr: parsed.titleAr,
      descriptionEn: parsed.descriptionEn || null,
      descriptionAr: parsed.descriptionAr || null,
      deadline,
      isActive: parsed.isActive ?? true,
      createdById: session.user.id,
    },
  });

  return NextResponse.json(
    {
      id: created.id,
      titleEn: created.titleEn,
      titleAr: created.titleAr,
      descriptionEn: created.descriptionEn,
      descriptionAr: created.descriptionAr,
      deadline: created.deadline ? created.deadline.toISOString() : null,
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    },
    { status: 201 },
  );
});
