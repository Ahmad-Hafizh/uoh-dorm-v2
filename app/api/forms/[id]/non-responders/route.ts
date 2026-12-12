import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { formatUniversityId } from "@/lib/university-id";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/forms/[id]/non-responders (ADMIN, STAFF)
 * Lists active, non-banned dorm students who have not yet submitted a response for this form.
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAnyScope("forms:read", "forms:manage");
  const { id } = await ctx.params;

  const form = await prisma.form.findUnique({ where: { id }, select: { id: true } });
  if (!form) throw notFound("Form not found");

  const [submissions, activeStudents] = await Promise.all([
    prisma.formSubmission.findMany({
      where: { formId: id },
      select: { studentId: true, universityId: true },
    }),
    prisma.student.findMany({
      where: {
        academicStatus: "ACTIVE",
        user: {
          role: "STUDENT",
          OR: [{ banned: false }, { banned: null }],
        },
      },
      orderBy: [{ roomNumber: "asc" }, { userId: "asc" }],
      select: {
        userId: true,
        arabicName: true,
        phone: true,
        residenceStatus: true,
        roomNumber: true,
        address: true,
        user: {
          select: {
            name: true,
            universityId: true,
          },
        },
      },
    }),
  ]);

  const respondedStudentIds = new Set<string>();
  const respondedUniversityIds = new Set<string>();
  for (const s of submissions) {
    if (s.studentId) respondedStudentIds.add(s.studentId);
    if (s.universityId) respondedUniversityIds.add(s.universityId);
  }

  const nonResponders = activeStudents
    .filter((s) => {
      if (respondedStudentIds.has(s.userId)) return false;
      if (s.user.universityId && respondedUniversityIds.has(s.user.universityId)) return false;
      return true;
    })
    .map((s) => ({
      id: s.userId,
      universityId: s.user.universityId
        ? (formatUniversityId(s.user.universityId) ?? s.user.universityId)
        : "",
      nameEn: s.user.name,
      nameAr: s.arabicName ?? null,
      phone: s.phone ?? null,
      residenceStatus: s.residenceStatus,
      roomNumber: s.residenceStatus === "INSIDE_SAKAN" ? (s.roomNumber ?? null) : (s.address ?? null),
    }));

  return NextResponse.json(nonResponders, {
    headers: { "Cache-Control": "no-store" },
  });
});
