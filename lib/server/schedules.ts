import prisma from "@/lib/prisma";
import { badRequest, notFound } from "@/lib/server/http";
import {
  detectScheduleOverlaps,
  formatMinuteTo24h,
  sortScheduleEntries,
} from "@/lib/schedule/time";
import type {
  AcademicTerm,
  Prisma,
  ScheduleEntry,
} from "@/prisma/generated/prisma/client";

export const academicTermInclude = {
  _count: { select: { schedules: true } },
} satisfies Prisma.AcademicTermInclude;

export type AcademicTermWithCount = Prisma.AcademicTermGetPayload<{
  include: typeof academicTermInclude;
}>;

export const studentScheduleInclude = {
  term: true,
  sourceFile: {
    select: {
      id: true,
      originalFilename: true,
      contentType: true,
      size: true,
      kind: true,
      createdAt: true,
    },
  },
  entries: true,
} satisfies Prisma.StudentScheduleInclude;

export type StudentScheduleWithRelations = Prisma.StudentScheduleGetPayload<{
  include: typeof studentScheduleInclude;
}>;

export function toAcademicTermDto(term: AcademicTerm & { _count?: { schedules: number } }) {
  return {
    id: term.id,
    code: term.code,
    nameEn: term.nameEn,
    nameAr: term.nameAr,
    isActive: term.isActive,
    startDate: term.startDate ? term.startDate.toISOString() : null,
    endDate: term.endDate ? term.endDate.toISOString() : null,
    ...(term._count ? { scheduleCount: term._count.schedules } : {}),
    createdAt: term.createdAt.toISOString(),
    updatedAt: term.updatedAt.toISOString(),
  };
}

export function toScheduleEntryDto(entry: ScheduleEntry) {
  return {
    id: entry.id,
    scheduleId: entry.scheduleId,
    crn: entry.crn,
    courseCode: entry.courseCode,
    section: entry.section,
    courseName: entry.courseName,
    creditHours: entry.creditHours,
    sessionType: entry.sessionType,
    dayOfWeek: entry.dayOfWeek,
    startMinute: entry.startMinute,
    endMinute: entry.endMinute,
    startTime: formatMinuteTo24h(entry.startMinute),
    endTime: formatMinuteTo24h(entry.endMinute),
    campus: entry.campus,
    building: entry.building,
    room: entry.room,
    instructor: entry.instructor,
    color: entry.color,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export function toStudentScheduleDto(schedule: StudentScheduleWithRelations) {
  const sortedEntries = sortScheduleEntries(schedule.entries);
  const overlaps = detectScheduleOverlaps(sortedEntries);

  return {
    schedule: {
      id: schedule.id,
      studentId: schedule.studentId,
      termId: schedule.termId,
      needsTransport: schedule.needsTransport,
      source: schedule.source,
      sourceFileId: schedule.sourceFileId,
      sourceFile: schedule.sourceFile
        ? {
            id: schedule.sourceFile.id,
            originalFilename: schedule.sourceFile.originalFilename,
            contentType: schedule.sourceFile.contentType,
            size: schedule.sourceFile.size,
            kind: schedule.sourceFile.kind,
            createdAt: schedule.sourceFile.createdAt.toISOString(),
          }
        : null,
      totalCredits: schedule.totalCredits,
      notes: schedule.notes,
      term: toAcademicTermDto(schedule.term),
      entries: sortedEntries.map(toScheduleEntryDto),
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    },
    sortedEntries,
    overlaps,
  };
}

/** Ensures the authenticated user has a linked Student profile and returns their userId (Student PK). */
export async function requireOwnStudentId(userId: string): Promise<string> {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { userId: true },
  });
  if (!student) {
    throw notFound("Student profile not found");
  }
  return student.userId;
}

/** Parses optional `?termId=...` query parameter, treating empty strings as omitted. */
export function readTermIdParam(req: Request): string | null {
  const raw = new URL(req.url).searchParams.get("termId");
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Resolves the target AcademicTerm from an optional termId, or falls back to the active term.
 * - If `termId` is provided and not found, throws 404.
 * - If `termId` is omitted and no active term exists, returns `{ activeTerm: null, targetTerm: null }`.
 */
export async function resolveOptionalTerm(termId: string | null) {
  const activeTerm = await prisma.academicTerm.findFirst({
    where: { isActive: true },
  });

  if (!termId) {
    return { activeTerm, targetTerm: activeTerm };
  }

  if (activeTerm && activeTerm.id === termId) {
    return { activeTerm, targetTerm: activeTerm };
  }

  const targetTerm = await prisma.academicTerm.findUnique({
    where: { id: termId },
  });
  if (!targetTerm) {
    throw notFound("Academic term not found");
  }
  return { activeTerm, targetTerm };
}

/** Ensures a verified FileRecord used as schedule sourceFileId is a PDF. */
export async function assertFileIsPdf(fileId: string) {
  const file = await prisma.fileRecord.findUnique({
    where: { id: fileId },
    select: { contentType: true },
  });
  if (!file || file.contentType !== "application/pdf") {
    throw badRequest("sourceFileId: schedule attachment must be a PDF file");
  }
}
