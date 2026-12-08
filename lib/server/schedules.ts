import prisma from "@/lib/prisma";
import { badRequest, notFound } from "@/lib/server/http";
import {
  addDaysToIsoDate,
  detectScheduleOverlaps,
  formatMinuteTo24h,
  getRiyadhTodayIsoDate,
  sortScheduleEntries,
} from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import type {
  AcademicTerm,
  CampusDayOverride,
  Prisma,
  ScheduleEntry,
  ScheduleEntryException,
} from "@/prisma/generated/prisma/client";

export const academicTermInclude = {
  _count: { select: { schedules: true } },
} satisfies Prisma.AcademicTermInclude;

export type AcademicTermWithCount = Prisma.AcademicTermGetPayload<{
  include: typeof academicTermInclude;
}>;

export function formatDateOnlyUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getActiveExceptionWindow(termEndDate?: Date | null): { gte: Date; lte: Date } {
  const todayIso = getRiyadhTodayIsoDate();
  const minIso = addDaysToIsoDate(todayIso, -7);
  const defaultMaxIso = addDaysToIsoDate(todayIso, 60);
  const gte = getRiyadhDateRange(minIso)!.dateOnlyUtc;
  let lte = getRiyadhDateRange(defaultMaxIso)!.dateOnlyUtc;
  if (termEndDate && termEndDate.getTime() > lte.getTime()) {
    lte = termEndDate;
  }
  return { gte, lte };
}

export function buildStudentScheduleInclude(termEndDate?: Date | null) {
  const window = getActiveExceptionWindow(termEndDate);
  return {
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
    entries: {
      include: {
        exceptions: {
          where: {
            date: {
              gte: window.gte,
              lte: window.lte,
            },
          },
          orderBy: { date: "asc" as const },
        },
      },
    },
  } satisfies Prisma.StudentScheduleInclude;
}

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
  entries: {
    include: {
      exceptions: {
        orderBy: { date: "asc" as const },
      },
    },
  },
} satisfies Prisma.StudentScheduleInclude;

export type StudentScheduleWithRelations = Prisma.StudentScheduleGetPayload<{
  include: typeof studentScheduleInclude;
}>;

export type ScheduleEntryWithExceptions = ScheduleEntry & {
  exceptions?: ScheduleEntryException[];
};

export function toScheduleExceptionDto(exception: ScheduleEntryException) {
  return {
    id: exception.id,
    entryId: exception.entryId,
    date: formatDateOnlyUtc(exception.date),
    type: exception.type,
    reason: exception.reason,
    createdAt: exception.createdAt.toISOString(),
    updatedAt: exception.updatedAt.toISOString(),
  };
}

export function toCampusOverrideDto(
  override: CampusDayOverride & { createdBy?: { id: string; name: string } | null },
) {
  return {
    id: override.id,
    termId: override.termId,
    date: formatDateOnlyUtc(override.date),
    type: override.type,
    building: override.building,
    titleEn: override.titleEn,
    titleAr: override.titleAr,
    notes: override.notes,
    createdById: override.createdById,
    createdByName: override.createdBy?.name ?? null,
    createdAt: override.createdAt.toISOString(),
    updatedAt: override.updatedAt.toISOString(),
  };
}

export async function listUpcomingCampusOverrides(termId: string, daysAhead = 30) {
  const todayIso = getRiyadhTodayIsoDate();
  const endIso = addDaysToIsoDate(todayIso, daysAhead);
  const gte = getRiyadhDateRange(todayIso)!.dateOnlyUtc;
  const lte = getRiyadhDateRange(endIso)!.dateOnlyUtc;

  const rows = await prisma.campusDayOverride.findMany({
    where: {
      termId,
      date: { gte, lte },
    },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return rows.map(toCampusOverrideDto);
}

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

export function toScheduleEntryDto(entry: ScheduleEntryWithExceptions) {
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
    isOnline: entry.isOnline,
    instructor: entry.instructor,
    color: entry.color,
    exceptions: (entry.exceptions ?? []).map(toScheduleExceptionDto),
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
