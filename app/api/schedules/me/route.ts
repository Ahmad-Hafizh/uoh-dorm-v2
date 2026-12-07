import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { assertFilesOwnedBy } from "@/lib/server/documents";
import { removeFileIfUnreferenced } from "@/lib/server/files";
import { computeUniqueTotalCredits } from "@/lib/schedule/time";
import { upsertMyScheduleSchema } from "@/lib/schedule/validation";
import {
  assertFileIsPdf,
  buildStudentScheduleInclude,
  listUpcomingCampusOverrides,
  readTermIdParam,
  requireOwnStudentId,
  resolveOptionalTerm,
  toAcademicTermDto,
  toStudentScheduleDto,
} from "@/lib/server/schedules";
import type { ScheduleExceptionType } from "@/prisma/generated/prisma/client";

function entryPreserveKey(entry: {
  dayOfWeek: string;
  startMinute: number;
  endMinute: number;
  crn?: string | null;
  courseCode?: string | null;
  courseName: string;
}): string {
  const identity = (entry.crn ?? entry.courseCode ?? entry.courseName).trim().toLowerCase();
  return `${entry.dayOfWeek}|${entry.startMinute}|${entry.endMinute}|${identity}`;
}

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
      campusOverrides: [],
    });
  }

  const [record, campusOverrides] = await Promise.all([
    prisma.studentSchedule.findUnique({
      where: { studentId_termId: { studentId, termId: targetTerm.id } },
      include: buildStudentScheduleInclude(targetTerm.endDate),
    }),
    listUpcomingCampusOverrides(targetTerm.id, 30),
  ]);

  if (!record) {
    return NextResponse.json({
      activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
      term: toAcademicTermDto(targetTerm),
      schedule: null,
      overlaps: [],
      campusOverrides,
    });
  }

  const { schedule, overlaps } = toStudentScheduleDto(record);
  return NextResponse.json({
    activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
    term: toAcademicTermDto(targetTerm),
    schedule,
    overlaps,
    campusOverrides,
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
      select: {
        id: true,
        sourceFileId: true,
        entries: {
          select: {
            dayOfWeek: true,
            startMinute: true,
            endMinute: true,
            crn: true,
            courseCode: true,
            courseName: true,
            exceptions: {
              select: {
                date: true,
                type: true,
                reason: true,
              },
            },
          },
        },
      },
    });

    const preservedExceptionsByKey = new Map<
      string,
      Array<{ date: Date; type: ScheduleExceptionType; reason: string | null }>
    >();
    if (existing) {
      for (const oldEntry of existing.entries) {
        if (oldEntry.exceptions.length === 0) continue;
        const key = entryPreserveKey(oldEntry);
        if (!preservedExceptionsByKey.has(key)) {
          preservedExceptionsByKey.set(key, oldEntry.exceptions);
        }
      }
    }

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
      const createdEntries = await tx.scheduleEntry.createManyAndReturn({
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
          isOnline: entry.isOnline ?? false,
          instructor: entry.instructor ?? null,
          color: entry.color ?? null,
        })),
        select: {
          id: true,
          dayOfWeek: true,
          startMinute: true,
          endMinute: true,
          crn: true,
          courseCode: true,
          courseName: true,
        },
      });

      if (preservedExceptionsByKey.size > 0) {
        const toRestore: Array<{
          entryId: string;
          date: Date;
          type: ScheduleExceptionType;
          reason: string | null;
        }> = [];
        for (const createdEntry of createdEntries) {
          const key = entryPreserveKey(createdEntry);
          const matched = preservedExceptionsByKey.get(key);
          if (!matched) continue;
          preservedExceptionsByKey.delete(key);
          for (const ex of matched) {
            toRestore.push({
              entryId: createdEntry.id,
              date: ex.date,
              type: ex.type,
              reason: ex.reason,
            });
          }
        }
        if (toRestore.length > 0) {
          await tx.scheduleEntryException.createMany({ data: toRestore, skipDuplicates: true });
        }
      }
    }

    const full = await tx.studentSchedule.findUniqueOrThrow({
      where: { id: upserted.id },
      include: buildStudentScheduleInclude(targetTerm.endDate),
    });

    return {
      saved: full,
      previousSourceFileId: existing?.sourceFileId ?? null,
    };
  });

  if (previousSourceFileId && previousSourceFileId !== nextSourceFileId) {
    await removeFileIfUnreferenced(previousSourceFileId);
  }

  const campusOverrides = await listUpcomingCampusOverrides(targetTerm.id, 30);
  const { schedule, overlaps } = toStudentScheduleDto(saved);
  return NextResponse.json({
    term: toAcademicTermDto(targetTerm),
    schedule,
    overlaps,
    campusOverrides,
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
