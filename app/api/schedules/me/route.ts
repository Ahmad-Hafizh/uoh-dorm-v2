import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { removeFileIfUnreferenced } from "@/lib/server/files";
import { computeUniqueTotalCredits } from "@/lib/schedule/time";
import { upsertMyScheduleSchema } from "@/lib/schedule/validation";
import {
  assertFileIsPdf,
  readTermIdParam,
  requireOwnStudentId,
  resolveOptionalTerm,
  studentScheduleInclude,
  toAcademicTermDto,
  toStudentScheduleDto,
} from "@/lib/server/schedules";

/**
 * GET /api/schedules/me — retrieve the signed-in student's schedule for `?termId=` or the active term.
 * Student identity is resolved strictly from the server session (anti-IDOR).
 */
export const GET = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);

  const termIdParam = readTermIdParam(req);
  const { activeTerm, targetTerm } = await resolveOptionalTerm(termIdParam);

  if (!targetTerm) {
    return NextResponse.json({
      activeTerm: null,
      term: null,
      schedule: null,
      overlaps: [],
    });
  }

  const record = await prisma.studentSchedule.findUnique({
    where: { studentId_termId: { studentId, termId: targetTerm.id } },
    include: studentScheduleInclude,
  });

  if (!record) {
    return NextResponse.json({
      activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
      term: toAcademicTermDto(targetTerm),
      schedule: null,
      overlaps: [],
    });
  }

  const { schedule, overlaps } = toStudentScheduleDto(record);
  return NextResponse.json({
    activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
    term: toAcademicTermDto(targetTerm),
    schedule,
    overlaps,
  });
});

/**
 * PUT /api/schedules/me — create or replace the signed-in student's schedule and entries atomically.
 * Student identity is resolved strictly from the server session. Cleans up replaced PDF files
 * after the transaction commits.
 */
export const PUT = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);
  const input = upsertMyScheduleSchema.parse(await readJson(req));

  const { targetTerm } = await resolveOptionalTerm(input.termId ?? null);
  if (!targetTerm) {
    throw badRequest("No active academic term is configured");
  }

  const nextSourceFileId = input.sourceFileId ?? null;
  if (nextSourceFileId) {
    await assertFilesOwnedBy([nextSourceFileId], session.user.id, false);
    await assertFileIsPdf(nextSourceFileId);
  }

  const totalCredits = computeUniqueTotalCredits(input.entries);

  const { saved, previousSourceFileId } = await prisma.$transaction(async (tx) => {
    const existing = await tx.studentSchedule.findUnique({
      where: { studentId_termId: { studentId, termId: targetTerm.id } },
      select: { id: true, sourceFileId: true },
    });

    const upserted = await tx.studentSchedule.upsert({
      where: { studentId_termId: { studentId, termId: targetTerm.id } },
      create: {
        studentId,
        termId: targetTerm.id,
        needsTransport: input.needsTransport,
        source: input.source,
        sourceFileId: nextSourceFileId,
        totalCredits,
        notes: input.notes ?? null,
      },
      update: {
        needsTransport: input.needsTransport,
        source: input.source,
        sourceFileId: nextSourceFileId,
        totalCredits,
        notes: input.notes ?? null,
      },
      select: { id: true },
    });

    await tx.scheduleEntry.deleteMany({ where: { scheduleId: upserted.id } });

    if (input.entries.length > 0) {
      await tx.scheduleEntry.createMany({
        data: input.entries.map((entry) => ({
          scheduleId: upserted.id,
          crn: entry.crn ?? null,
          courseCode: entry.courseCode ?? null,
          section: entry.section ?? null,
          courseName: entry.courseName,
          creditHours: entry.creditHours ?? null,
          sessionType: entry.sessionType,
          dayOfWeek: entry.dayOfWeek,
          startMinute: entry.startMinute,
          endMinute: entry.endMinute,
          campus: entry.campus ?? null,
          building: entry.building ?? null,
          room: entry.room ?? null,
          instructor: entry.instructor ?? null,
          color: entry.color ?? null,
        })),
      });
    }

    const full = await tx.studentSchedule.findUniqueOrThrow({
      where: { id: upserted.id },
      include: studentScheduleInclude,
    });

    return {
      saved: full,
      previousSourceFileId: existing?.sourceFileId ?? null,
    };
  });

  if (previousSourceFileId && previousSourceFileId !== nextSourceFileId) {
    await removeFileIfUnreferenced(previousSourceFileId);
  }

  const { schedule, overlaps } = toStudentScheduleDto(saved);
  return NextResponse.json({
    term: toAcademicTermDto(targetTerm),
    schedule,
    overlaps,
  });
});

/**
 * DELETE /api/schedules/me — delete the signed-in student's schedule for `?termId=` or the active term,
 * then clean up its source PDF file if unreferenced.
 */
export const DELETE = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);

  const termIdParam = readTermIdParam(req);
  const { targetTerm } = await resolveOptionalTerm(termIdParam);
  if (!targetTerm) {
    throw badRequest("No active academic term is configured");
  }

  const previousSourceFileId = await prisma.$transaction(async (tx) => {
    const existing = await tx.studentSchedule.findUnique({
      where: { studentId_termId: { studentId, termId: targetTerm.id } },
      select: { id: true, sourceFileId: true },
    });
    if (!existing) {
      throw notFound("Schedule not found");
    }
    await tx.studentSchedule.delete({ where: { id: existing.id } });
    return existing.sourceFileId;
  });

  if (previousSourceFileId) {
    await removeFileIfUnreferenced(previousSourceFileId);
  }

  return NextResponse.json({ ok: true });
});
