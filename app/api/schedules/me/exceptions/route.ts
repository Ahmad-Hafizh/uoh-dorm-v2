import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { formatMinuteTo24h } from "@/lib/schedule/time";
import { createScheduleExceptionSchema } from "@/lib/schedule/validation";
import {
  readTermIdParam,
  requireOwnStudentId,
  resolveOptionalTerm,
  toAcademicTermDto,
  toScheduleExceptionDto,
} from "@/lib/server/schedules";

/**
 * GET /api/schedules/me/exceptions — list all single-date schedule exceptions owned by the signed-in student
 * for `?termId=` or the active term (STUDENT only).
 */
export const GET = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);

  const termIdParam = readTermIdParam(req);
  const { targetTerm } = await resolveOptionalTerm(termIdParam);

  if (!targetTerm) {
    return NextResponse.json({ term: null, exceptions: [] });
  }

  const rows = await prisma.scheduleEntryException.findMany({
    where: {
      entry: {
        schedule: {
          studentId,
          termId: targetTerm.id,
        },
      },
    },
    include: {
      entry: {
        select: {
          id: true,
          courseCode: true,
          courseName: true,
          dayOfWeek: true,
          startMinute: true,
          endMinute: true,
          building: true,
          room: true,
        },
      },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({
    term: toAcademicTermDto(targetTerm),
    exceptions: rows.map((row) => ({
      ...toScheduleExceptionDto(row),
      entry: {
        id: row.entry.id,
        courseCode: row.entry.courseCode,
        courseName: row.entry.courseName,
        dayOfWeek: row.entry.dayOfWeek,
        startTime: formatMinuteTo24h(row.entry.startMinute),
        endTime: formatMinuteTo24h(row.entry.endMinute),
        building: row.entry.building,
        room: row.entry.room,
      },
    })),
  });
});

/**
 * POST /api/schedules/me/exceptions — upsert a single-date exception (CANCELLED / ONLINE)
 * for one of the signed-in student's own schedule entries (STUDENT only, strict anti-IDOR).
 */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const studentId = await requireOwnStudentId(session.user.id);
  const input = createScheduleExceptionSchema.parse(await readJson(req));

  const entry = await prisma.scheduleEntry.findUnique({
    where: { id: input.entryId },
    select: {
      id: true,
      dayOfWeek: true,
      schedule: {
        select: { studentId: true },
      },
    },
  });

  // Anti-IDOR: return 404 when entry does not exist or belongs to another student
  if (!entry || entry.schedule.studentId !== studentId) {
    throw notFound("Schedule entry not found");
  }

  const dateRange = getRiyadhDateRange(input.date);
  if (!dateRange) {
    throw badRequest("Invalid calendar date");
  }

  if (dateRange.dayOfWeek !== entry.dayOfWeek) {
    throw badRequest(
      `Selected date (${input.date}) is ${dateRange.dayOfWeek}, which does not match this class day (${entry.dayOfWeek})`,
    );
  }

  const saved = await prisma.scheduleEntryException.upsert({
    where: {
      entryId_date: {
        entryId: entry.id,
        date: dateRange.dateOnlyUtc,
      },
    },
    create: {
      entryId: entry.id,
      date: dateRange.dateOnlyUtc,
      type: input.type,
      reason: input.reason ?? null,
    },
    update: {
      type: input.type,
      reason: input.reason ?? null,
    },
  });

  return NextResponse.json({ exception: toScheduleExceptionDto(saved) }, { status: 201 });
});
