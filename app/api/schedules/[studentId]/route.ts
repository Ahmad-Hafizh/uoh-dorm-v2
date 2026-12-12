import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { computeDailySummaries } from "@/lib/schedule/time";
import {
  buildStudentScheduleInclude,
  listUpcomingCampusOverrides,
  readTermIdParam,
  resolveOptionalTerm,
  toAcademicTermDto,
  toStudentScheduleDto,
} from "@/lib/server/schedules";

type Ctx = { params: Promise<{ studentId: string }> };

/**
 * GET /api/schedules/[studentId] — view a student's schedule and Sun–Thu daily transport/gap
 * summary for `?termId=` or the active term (ADMIN & STAFF only).
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { studentId } = await params;

  const student = await prisma.student.findFirst({
    where: { userId: studentId, user: { role: "STUDENT" } },
    select: {
      userId: true,
      arabicName: true,
      nationality: true,
      phone: true,
      academicYear: true,
      academicStatus: true,
      residenceStatus: true,
      roomNumber: true,
      program: {
        select: {
          id: true,
          nameEn: true,
          nameAr: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          universityId: true,
          email: true,
        },
      },
    },
  });

  if (!student) {
    throw notFound("Student not found");
  }

  const studentSummary = {
    userId: student.userId,
    universityId: student.user.universityId,
    name: student.user.name,
    arabicName: student.arabicName,
    email: student.user.email,
    phone: student.phone,
    nationality: student.nationality,
    academicYear: student.academicYear,
    academicStatus: student.academicStatus,
    residenceStatus: student.residenceStatus,
    roomNumber: student.roomNumber,
    program: student.program,
  };

  const termIdParam = readTermIdParam(req);
  const { activeTerm, targetTerm } = await resolveOptionalTerm(termIdParam);

  if (!targetTerm) {
    return NextResponse.json({
      student: studentSummary,
      activeTerm: null,
      term: null,
      schedule: null,
      overlaps: [],
      dailySummaries: computeDailySummaries([]),
      campusOverrides: [],
    });
  }

  const [record, campusOverrides] = await Promise.all([
    prisma.studentSchedule.findUnique({
      where: { studentId_termId: { studentId: student.userId, termId: targetTerm.id } },
      include: buildStudentScheduleInclude(targetTerm.endDate),
    }),
    listUpcomingCampusOverrides(targetTerm.id, 30),
  ]);

  if (!record) {
    return NextResponse.json({
      student: studentSummary,
      activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
      term: toAcademicTermDto(targetTerm),
      schedule: null,
      overlaps: [],
      dailySummaries: computeDailySummaries([]),
      campusOverrides,
    });
  }

  const { schedule, sortedEntries, overlaps } = toStudentScheduleDto(record);
  const dailySummaries = computeDailySummaries(sortedEntries);

  return NextResponse.json({
    student: studentSummary,
    activeTerm: activeTerm ? toAcademicTermDto(activeTerm) : null,
    term: toAcademicTermDto(targetTerm),
    schedule,
    overlaps,
    dailySummaries,
    campusOverrides,
  });
});
