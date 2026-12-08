import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { conflict, handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import { createAcademicTermSchema } from "@/lib/schedule/validation";
import { academicTermInclude, toAcademicTermDto } from "@/lib/server/schedules";

/**
 * GET /api/academic-terms — list all academic terms sorted by active status, start date,
 * and creation time, along with `activeTerm` (all authenticated roles).
 */
export const GET = handle(async () => {
  await requireSession();

  const terms = await prisma.academicTerm.findMany({
    orderBy: [{ isActive: "desc" }, { startDate: "desc" }, { createdAt: "desc" }],
    include: academicTermInclude,
  });

  const mapped = terms.map(toAcademicTermDto);
  const activeTerm = mapped.find((t) => t.isActive) ?? null;

  return NextResponse.json({
    terms: mapped,
    activeTerm,
  });
});

/**
 * POST /api/academic-terms — create a new academic term (ADMIN only).
 * When `isActive === true`, deactivates any currently active term atomically in a transaction
 * to satisfy `academic_term_single_active_unique`.
 */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const data = createAcademicTermSchema.parse(await readJson(req));

  try {
    const created = data.isActive
      ? await prisma.$transaction(async (tx) => {
          await tx.academicTerm.updateMany({
            where: { isActive: true },
            data: { isActive: false },
          });
          return tx.academicTerm.create({
            data: {
              code: data.code,
              nameEn: data.nameEn,
              nameAr: data.nameAr,
              isActive: true,
              startDate: data.startDate ?? null,
              endDate: data.endDate ?? null,
            },
            include: academicTermInclude,
          });
        })
      : await prisma.academicTerm.create({
          data: {
            code: data.code,
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            isActive: false,
            startDate: data.startDate ?? null,
            endDate: data.endDate ?? null,
          },
          include: academicTermInclude,
        });

    return NextResponse.json(toAcademicTermDto(created), { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw conflict(`Academic term with code "${data.code}" already exists`);
    }
    throw err;
  }
});
