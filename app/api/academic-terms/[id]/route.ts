import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, conflict, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { updateAcademicTermSchema } from "@/lib/schedule/validation";
import { academicTermInclude, toAcademicTermDto } from "@/lib/server/schedules";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/academic-terms/[id] — update an academic term (ADMIN only).
 * Switching `isActive` to `true` atomically deactivates the previously active term inside a
 * transaction so `academic_term_single_active_unique` is never violated.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;
  const data = updateAcademicTermSchema.parse(await readJson(req));

  const existing = await prisma.academicTerm.findUnique({ where: { id } });
  if (!existing) {
    throw notFound("Academic term not found");
  }

  const effectiveStart = data.startDate !== undefined ? data.startDate : existing.startDate;
  const effectiveEnd = data.endDate !== undefined ? data.endDate : existing.endDate;
  if (effectiveStart && effectiveEnd && effectiveEnd.getTime() < effectiveStart.getTime()) {
    throw badRequest("endDate must be on or after startDate");
  }

  const updateData: Prisma.AcademicTermUpdateInput = {
    ...(data.code !== undefined ? { code: data.code } : {}),
    ...(data.nameEn !== undefined ? { nameEn: data.nameEn } : {}),
    ...(data.nameAr !== undefined ? { nameAr: data.nameAr } : {}),
    ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
    ...(data.endDate !== undefined ? { endDate: data.endDate } : {}),
  };

  try {
    const updated =
      data.isActive === true
        ? await prisma.$transaction(async (tx) => {
            await tx.academicTerm.updateMany({
              where: { isActive: true, NOT: { id } },
              data: { isActive: false },
            });
            return tx.academicTerm.update({
              where: { id },
              data: updateData,
              include: academicTermInclude,
            });
          })
        : await prisma.academicTerm.update({
            where: { id },
            data: updateData,
            include: academicTermInclude,
          });

    return NextResponse.json(toAcademicTermDto(updated));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw conflict("An academic term with this code already exists");
    }
    throw err;
  }
});

/**
 * DELETE /api/academic-terms/[id] — delete an inactive, unused academic term (ADMIN only).
 * Rejects with 409 Conflict if the term is active or still has student schedules.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;

  await prisma.$transaction(async (tx) => {
    const term = await tx.academicTerm.findUnique({
      where: { id },
      include: { _count: { select: { schedules: true } } },
    });
    if (!term) {
      throw notFound("Academic term not found");
    }
    if (term.isActive) {
      throw conflict("Cannot delete the active academic term");
    }
    if (term._count.schedules > 0) {
      throw conflict(
        `Cannot delete this academic term because ${term._count.schedules} student schedule(s) are linked to it`,
      );
    }
    await tx.academicTerm.delete({ where: { id } });
  });

  return NextResponse.json({ ok: true });
});
