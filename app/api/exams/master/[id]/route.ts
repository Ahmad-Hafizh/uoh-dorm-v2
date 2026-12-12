import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  formatCourseCodeDisplay,
  normalizeCourseCode,
  updateExamMasterEntrySchema,
} from "@/lib/schedule/exam-validation";
import { examMasterInclude, toExamMasterEntryDto } from "@/lib/server/exams";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/exams/master/[id] — Update a single ExamMasterEntry (ADMIN & STAFF). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;
  const input = updateExamMasterEntrySchema.parse(await readJson(req));

  const existing = await prisma.examMasterEntry.findUnique({ where: { id } });
  if (!existing) throw notFound("Exam master entry not found");

  const nextStart = input.startMinute ?? existing.startMinute;
  const nextEnd = input.endMinute ?? existing.endMinute;
  if (nextEnd <= nextStart) {
    throw badRequest("endMinute must be greater than startMinute");
  }

  let nextDateUtc: Date | undefined;
  if (input.examDate !== undefined) {
    const range = getRiyadhDateRange(input.examDate);
    if (!range) throw badRequest("examDate must be a valid YYYY-MM-DD calendar date");
    nextDateUtc = range.dateOnlyUtc;
  }

  if (input.zoneId) {
    const zoneExists = await prisma.transportZone.findUnique({
      where: { id: input.zoneId },
      select: { id: true },
    });
    if (!zoneExists) throw badRequest("Referenced transport zone does not exist");
  }

  const updated = await prisma.examMasterEntry.update({
    where: { id },
    data: {
      ...(input.courseCode !== undefined
        ? {
            normalizedCourseCode: normalizeCourseCode(input.courseCode),
            courseCode: formatCourseCodeDisplay(input.courseCode),
          }
        : {}),
      ...(input.courseNameEn !== undefined ? { courseNameEn: input.courseNameEn } : {}),
      ...(input.courseNameAr !== undefined ? { courseNameAr: input.courseNameAr } : {}),
      ...(input.faculty !== undefined ? { faculty: input.faculty } : {}),
      ...(input.slotType !== undefined ? { slotType: input.slotType } : {}),
      ...(nextDateUtc !== undefined ? { examDate: nextDateUtc } : {}),
      ...(input.startMinute !== undefined ? { startMinute: input.startMinute } : {}),
      ...(input.endMinute !== undefined ? { endMinute: input.endMinute } : {}),
      ...(input.isOnline !== undefined ? { isOnline: input.isOnline } : {}),
      ...(input.building !== undefined ? { building: input.building } : {}),
      ...(input.room !== undefined ? { room: input.room } : {}),
      ...(input.zoneId !== undefined ? { zoneId: input.zoneId } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
    include: examMasterInclude,
  });

  return NextResponse.json({ entry: toExamMasterEntryDto(updated) });
});

/** DELETE /api/exams/master/[id] — Delete a single ExamMasterEntry (ADMIN & STAFF). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("transport:manage");
  const { id } = await params;

  const existing = await prisma.examMasterEntry.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) throw notFound("Exam master entry not found");

  await prisma.examMasterEntry.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
