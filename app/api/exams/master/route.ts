import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, readJson } from "@/lib/server/http";
import { isAdminRole } from "@/lib/rbac-shared";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  EXAM_SLOT_TYPES,
  examMasterEntryInputSchema,
  formatCourseCodeDisplay,
  normalizeCourseCode,
  type ExamSlotTypeValue,
} from "@/lib/schedule/exam-validation";
import {
  examMasterInclude,
  resolveTargetTerm,
  toExamMasterEntryDto,
} from "@/lib/server/exams";
import type { Prisma } from "@/prisma/generated/prisma/client";

/**
 * GET /api/exams/master — List official ExamMasterEntry records for a term with optional filters:
 * `?termId=...&faculty=...&slotType=REGULAR|TAARUDH&search=...&date=YYYY-MM-DD`.
 * Ordered by `examDate asc, startMinute asc`. ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);

  const term = await resolveTargetTerm(searchParams.get("termId"));
  if (!term) {
    return NextResponse.json(
      { term: null, entries: [], faculties: [], dates: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const faculty = searchParams.get("faculty")?.trim() || undefined;
  const rawSlotType = searchParams.get("slotType")?.trim().toUpperCase();
  const slotType =
    rawSlotType && EXAM_SLOT_TYPES.includes(rawSlotType as ExamSlotTypeValue)
      ? (rawSlotType as ExamSlotTypeValue)
      : undefined;
  const search = searchParams.get("search")?.trim() || undefined;
  const dateParam = searchParams.get("date")?.trim() || undefined;

  const where: Prisma.ExamMasterEntryWhereInput = {
    termId: term.id,
    ...(faculty ? { faculty } : {}),
    ...(slotType ? { slotType } : {}),
  };

  if (dateParam) {
    const range = getRiyadhDateRange(dateParam);
    if (!range) throw badRequest("date must be a valid YYYY-MM-DD calendar date");
    where.examDate = range.dateOnlyUtc;
  }

  if (search) {
    const normSearch = normalizeCourseCode(search);
    where.OR = [
      { courseCode: { contains: search, mode: "insensitive" } },
      ...(normSearch ? [{ normalizedCourseCode: { contains: normSearch, mode: "insensitive" as const } }] : []),
      { courseNameEn: { contains: search, mode: "insensitive" } },
      { courseNameAr: { contains: search, mode: "insensitive" } },
      { faculty: { contains: search, mode: "insensitive" } },
      { building: { contains: search, mode: "insensitive" } },
      { room: { contains: search, mode: "insensitive" } },
    ];
  }

  const [rows, allForMeta] = await Promise.all([
    prisma.examMasterEntry.findMany({
      where,
      include: examMasterInclude,
      orderBy: [{ examDate: "asc" }, { startMinute: "asc" }, { courseCode: "asc" }],
    }),
    prisma.examMasterEntry.findMany({
      where: { termId: term.id },
      select: { faculty: true, examDate: true },
    }),
  ]);

  const faculties = [
    ...new Set(
      allForMeta
        .map((r) => r.faculty?.trim())
        .filter((f): f is string => Boolean(f)),
    ),
  ].sort((a, b) => a.localeCompare(b));

  const dtos = rows.map(toExamMasterEntryDto);
  const dates = [...new Set(dtos.map((d) => d.examDate))].sort();

  return NextResponse.json(
    {
      term: {
        id: term.id,
        code: term.code,
        nameEn: term.nameEn,
        nameAr: term.nameAr,
        isActive: term.isActive,
      },
      entries: dtos,
      faculties,
      dates,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * POST /api/exams/master — Create or upsert a single ExamMasterEntry for `(termId, normalizedCourseCode, slotType)`.
 * ADMIN & STAFF only.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireScope("transport:manage");
  const input = examMasterEntryInputSchema.parse(await readJson(req));

  const term = await resolveTargetTerm(input.termId);
  if (!term) {
    throw badRequest("No active academic term found");
  }

  const dateRange = getRiyadhDateRange(input.examDate);
  if (!dateRange) {
    throw badRequest("examDate must be a valid YYYY-MM-DD calendar date");
  }

  if (input.zoneId) {
    const zoneExists = await prisma.transportZone.findUnique({
      where: { id: input.zoneId },
      select: { id: true },
    });
    if (!zoneExists) throw badRequest("Referenced transport zone does not exist");
  }

  const normalizedCourseCode = normalizeCourseCode(input.courseCode);
  const displayCode = formatCourseCodeDisplay(input.courseCode);

  const upserted = await prisma.examMasterEntry.upsert({
    where: {
      termId_normalizedCourseCode_slotType: {
        termId: term.id,
        normalizedCourseCode,
        slotType: input.slotType,
      },
    },
    create: {
      termId: term.id,
      normalizedCourseCode,
      courseCode: displayCode,
      courseNameEn: input.courseNameEn ?? null,
      courseNameAr: input.courseNameAr ?? null,
      faculty: input.faculty ?? null,
      slotType: input.slotType,
      examDate: dateRange.dateOnlyUtc,
      startMinute: input.startMinute,
      endMinute: input.endMinute,
      isOnline: input.isOnline,
      building: input.building ?? null,
      room: input.room ?? null,
      zoneId: input.zoneId ?? null,
      notes: input.notes ?? null,
      createdById: session.user.id,
    },
    update: {
      courseCode: displayCode,
      courseNameEn: input.courseNameEn ?? null,
      courseNameAr: input.courseNameAr ?? null,
      faculty: input.faculty ?? null,
      examDate: dateRange.dateOnlyUtc,
      startMinute: input.startMinute,
      endMinute: input.endMinute,
      isOnline: input.isOnline,
      building: input.building ?? null,
      room: input.room ?? null,
      zoneId: input.zoneId ?? null,
      notes: input.notes ?? null,
    },
    include: examMasterInclude,
  });

  return NextResponse.json({ entry: toExamMasterEntryDto(upserted) }, { status: 201 });
});

/**
 * DELETE /api/exams/master — Bulk delete ExamMasterEntry records for a term:
 * `?termId=...&faculty=...&slotType=REGULAR|TAARUDH`.
 * - If `faculty` or `slotType` is specified: ADMIN & STAFF allowed.
 * - If both are omitted (clearing the entire term's exam master): ADMIN only (403 for STAFF).
 * Safe against `StudentExamOverride.masterEntryId` (`onDelete: SetNull`).
 */
export const DELETE = handle(async (req: Request) => {
  const session = await requireScope("transport:manage");
  const { searchParams } = new URL(req.url);

  const faculty = searchParams.get("faculty")?.trim() || undefined;
  const rawSlotType = searchParams.get("slotType")?.trim().toUpperCase();
  let slotType: ExamSlotTypeValue | undefined;
  if (rawSlotType) {
    if (!EXAM_SLOT_TYPES.includes(rawSlotType as ExamSlotTypeValue)) {
      throw badRequest("slotType must be REGULAR or TAARUDH");
    }
    slotType = rawSlotType as ExamSlotTypeValue;
  }

  if (!faculty && !slotType && !isAdminRole(session.user)) {
    throw forbidden("Only administrators can clear all exam master entries for a term");
  }

  const term = await resolveTargetTerm(searchParams.get("termId"));
  if (!term) {
    return NextResponse.json({ deletedCount: 0 });
  }

  const result = await prisma.examMasterEntry.deleteMany({
    where: {
      termId: term.id,
      ...(faculty ? { faculty } : {}),
      ...(slotType ? { slotType } : {}),
    },
  });

  return NextResponse.json({ deletedCount: result.count });
});
