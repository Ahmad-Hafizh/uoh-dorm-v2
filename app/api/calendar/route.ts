import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  badRequest,
  conflict,
  handle,
  readJson,
  requireRole,
  requireSession,
} from "@/lib/server/http";
import { hasScope } from "@/lib/rbac-shared";
import { requireScope } from "@/lib/server/rbac";
import { getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  buildCalendarDedupKey,
  calendarEventInputSchema,
  type AcademicCalendarCategoryValue,
} from "@/lib/calendar/calendar-validation";
import {
  calendarEventInclude,
  getSubmittedFormIdsForStudent,
  toAcademicCalendarEventDto,
} from "@/lib/server/calendar";
import type { Prisma } from "@/prisma/generated/prisma/client";

/**
 * GET /api/calendar — List AcademicCalendarEvent items.
 * Accessible to all authenticated roles (`STUDENT`, `STAFF`, `ADMIN`).
 * Filters: `?academicYear=...&termId=...&category=...&search=...&upcomingOnly=true&includeUnpublished=true`.
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const canManageCalendar = hasScope(session.user, "calendar:manage");
  const isStudent = session.user.role === "STUDENT";

  const { searchParams } = new URL(req.url);
  const academicYear = searchParams.get("academicYear")?.trim() || null;
  const termId = searchParams.get("termId")?.trim() || null;
  const categoryRaw = searchParams.get("category")?.trim().toUpperCase() || null;
  const search = searchParams.get("search")?.trim() || null;
  const upcomingOnly = searchParams.get("upcomingOnly")?.toLowerCase() === "true";
  const includeUnpublished =
    canManageCalendar && searchParams.get("includeUnpublished")?.toLowerCase() === "true";

  let category: AcademicCalendarCategoryValue | null = null;
  if (categoryRaw) {
    if (!(ACADEMIC_CALENDAR_CATEGORIES as readonly string[]).includes(categoryRaw)) {
      throw badRequest("category: invalid academic calendar category");
    }
    category = categoryRaw as AcademicCalendarCategoryValue;
  }

  const todayDate = getRiyadhTodayIsoDate();
  const todayRange = getRiyadhDateRange(todayDate)!;

  const where: Prisma.AcademicCalendarEventWhereInput = {
    ...(includeUnpublished ? {} : { isPublished: true }),
    ...(academicYear ? { academicYear } : {}),
    ...(termId ? { termId } : {}),
    ...(category ? { category } : {}),
    ...(upcomingOnly ? { endDate: { gte: todayRange.dateOnlyUtc } } : {}),
    ...(search
      ? {
          OR: [
            { titleEn: { contains: search, mode: "insensitive" } },
            { titleAr: { contains: search, mode: "insensitive" } },
            { descriptionEn: { contains: search, mode: "insensitive" } },
            { descriptionAr: { contains: search, mode: "insensitive" } },
            { location: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, distinctYears, activeTerm] = await Promise.all([
    prisma.academicCalendarEvent.findMany({
      where,
      include: calendarEventInclude,
      orderBy: [{ startDate: "asc" }, { endDate: "asc" }, { createdAt: "asc" }],
    }),
    prisma.academicCalendarEvent.findMany({
      where: includeUnpublished ? {} : { isPublished: true },
      select: { academicYear: true },
      distinct: ["academicYear"],
      orderBy: { academicYear: "desc" },
    }),
    prisma.academicTerm.findFirst({
      where: { isActive: true },
      select: { id: true, code: true, nameEn: true, nameAr: true },
    }),
  ]);

  const linkedFormIds = rows
    .map((r) => r.linkedFormId)
    .filter((id): id is string => Boolean(id));

  const submittedFormIds = isStudent
    ? await getSubmittedFormIdsForStudent(session.user.id, linkedFormIds)
    : new Set<string>();

  const now = new Date();
  const events = rows.map((r) =>
    toAcademicCalendarEventDto(r, {
      todayRiyadhIso: todayDate,
      submittedFormIds,
      now,
    }),
  );

  return NextResponse.json(
    {
      events,
      academicYears: distinctYears.map((y) => y.academicYear),
      activeTerm,
      todayDate,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * POST /api/calendar — Create a single AcademicCalendarEvent. ADMIN & STAFF only.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireScope("calendar:manage");
  const input = calendarEventInputSchema.parse(await readJson(req));

  const startRange = getRiyadhDateRange(input.startDate);
  const endRange = getRiyadhDateRange(input.endDate);
  const resumeRange = input.resumeDate ? getRiyadhDateRange(input.resumeDate) : null;
  if (!startRange || !endRange || (input.resumeDate && !resumeRange)) {
    throw badRequest("Invalid calendar date format (expected YYYY-MM-DD)");
  }

  if (input.termId) {
    const termExists = await prisma.academicTerm.findUnique({
      where: { id: input.termId },
      select: { id: true },
    });
    if (!termExists) throw badRequest("Referenced academic term does not exist");
  }

  if (input.linkedFormId) {
    const formExists = await prisma.form.findUnique({
      where: { id: input.linkedFormId },
      select: { id: true },
    });
    if (!formExists) throw badRequest("Referenced form does not exist");
  }

  const dedupKey = buildCalendarDedupKey({
    startDate: input.startDate,
    category: input.category,
    titleEn: input.titleEn,
    titleAr: input.titleAr,
  });

  const existing = await prisma.academicCalendarEvent.findUnique({
    where: {
      academicYear_dedupKey: {
        academicYear: input.academicYear,
        dedupKey,
      },
    },
    select: { id: true },
  });
  if (existing) {
    throw conflict("An academic calendar event with the same date, category, and title already exists for this academic year");
  }

  const created = await prisma.academicCalendarEvent.create({
    data: {
      academicYear: input.academicYear,
      termId: input.termId ?? null,
      dedupKey,
      category: input.category,
      titleEn: input.titleEn,
      titleAr: input.titleAr,
      descriptionEn: input.descriptionEn ?? null,
      descriptionAr: input.descriptionAr ?? null,
      location: input.location ?? null,
      startDate: startRange.dateOnlyUtc,
      endDate: endRange.dateOnlyUtc,
      resumeDate: resumeRange ? resumeRange.dateOnlyUtc : null,
      hijriLabel: input.hijriLabel ?? null,
      suggestedTransportAction: input.suggestedTransportAction,
      linkedFormId: input.linkedFormId ?? null,
      actionUrl: input.actionUrl ?? null,
      actionLabelEn: input.actionLabelEn ?? null,
      actionLabelAr: input.actionLabelAr ?? null,
      isPublished: input.isPublished,
      createdById: session.user.id,
    },
    include: calendarEventInclude,
  });

  return NextResponse.json(
    { event: toAcademicCalendarEventDto(created) },
    { status: 201 },
  );
});

/**
 * DELETE /api/calendar?academicYear=... — Bulk clear all AcademicCalendarEvents for a specific academic year.
 * ADMIN only (403 for STAFF/STUDENT).
 */
export const DELETE = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { searchParams } = new URL(req.url);
  const academicYear = searchParams.get("academicYear")?.trim();
  if (!academicYear) {
    throw badRequest("academicYear query parameter is required");
  }

  const result = await prisma.academicCalendarEvent.deleteMany({
    where: { academicYear },
  });

  return NextResponse.json({
    academicYear,
    deletedCount: result.count,
  });
});
