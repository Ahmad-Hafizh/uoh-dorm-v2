import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  formatCourseCodeDisplay,
  normalizeCourseCode,
  studentExamOverrideInputSchema,
} from "@/lib/schedule/exam-validation";
import { resolveTargetTerm, toStudentExamOverrideDto } from "@/lib/server/exams";

/**
 * PUT /api/exams/me/overrides — Create or update a student's own exam override
 * (`USE_TAARUDH_MASTER`, `CUSTOM_DATE`, or `NO_EXAM`) for `(studentId, termId, normalizedCourseCode)`.
 * STUDENT-only (anti-IDOR: always bound to `session.user.id`).
 */
export const PUT = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const input = studentExamOverrideInputSchema.parse(await readJson(req));

  const term = await resolveTargetTerm(input.termId);
  if (!term) {
    throw badRequest("No active academic term found");
  }

  const normalizedCourseCode = normalizeCourseCode(input.courseCode);
  const displayCode = formatCourseCodeDisplay(input.courseCode);

  let masterEntryId: string | null = null;
  let examDateUtc: Date | null = null;
  let startMinute: number | null = null;
  let endMinute: number | null = null;
  let isOnline = false;
  let building: string | null = null;
  let room: string | null = null;

  if (input.mode === "USE_TAARUDH_MASTER") {
    const master = await prisma.examMasterEntry.findFirst({
      where: {
        id: input.masterEntryId!,
        termId: term.id,
      },
      select: { id: true, normalizedCourseCode: true },
    });
    if (!master) {
      throw notFound("Referenced exam master entry not found for this term");
    }
    if (master.normalizedCourseCode !== normalizedCourseCode) {
      throw badRequest("masterEntryId does not match the specified courseCode");
    }
    masterEntryId = master.id;
  } else if (input.mode === "CUSTOM_DATE") {
    const range = getRiyadhDateRange(input.examDate!);
    if (!range) throw badRequest("examDate must be a valid YYYY-MM-DD calendar date");
    examDateUtc = range.dateOnlyUtc;
    startMinute = input.startMinute!;
    endMinute = input.endMinute!;
    isOnline = input.isOnline;
    building = input.building ?? null;
    room = input.room ?? null;
  }

  const upserted = await prisma.studentExamOverride.upsert({
    where: {
      studentId_termId_normalizedCourseCode: {
        studentId: session.user.id,
        termId: term.id,
        normalizedCourseCode,
      },
    },
    create: {
      studentId: session.user.id,
      termId: term.id,
      normalizedCourseCode,
      courseCode: displayCode,
      courseName: input.courseName ?? null,
      mode: input.mode,
      masterEntryId,
      examDate: examDateUtc,
      startMinute,
      endMinute,
      isOnline,
      building,
      room,
      notes: input.notes ?? null,
    },
    update: {
      courseCode: displayCode,
      courseName: input.courseName ?? null,
      mode: input.mode,
      masterEntryId,
      examDate: examDateUtc,
      startMinute,
      endMinute,
      isOnline,
      building,
      room,
      notes: input.notes ?? null,
    },
  });

  return NextResponse.json({ override: toStudentExamOverrideDto(upserted) });
});
