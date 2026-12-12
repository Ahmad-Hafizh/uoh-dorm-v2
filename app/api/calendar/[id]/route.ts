import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  badRequest,
  conflict,
  handle,
  notFound,
  readJson,
  requireSession,
} from "@/lib/server/http";
import { hasScope } from "@/lib/rbac-shared";
import { requireScope } from "@/lib/server/rbac";
import { formatDateOnlyUtc } from "@/lib/server/schedules";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  buildCalendarDedupKey,
  calendarEventUpdateSchema,
} from "@/lib/calendar/calendar-validation";
import {
  calendarEventInclude,
  getSubmittedFormIdsForStudent,
  toAcademicCalendarEventDto,
} from "@/lib/server/calendar";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/calendar/[id] — Retrieve a single AcademicCalendarEvent.
 * Returns 404 if STUDENT requests an unpublished event.
 */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const { id } = await params;

  const event = await prisma.academicCalendarEvent.findUnique({
    where: { id },
    include: calendarEventInclude,
  });

  if (!event) throw notFound("Academic calendar event not found");
  const canManageCalendar = hasScope(session.user, "calendar:manage");
  if (!canManageCalendar && !event.isPublished) {
    throw notFound("Academic calendar event not found");
  }

  const submittedFormIds =
    session.user.role === "STUDENT" && event.linkedFormId
      ? await getSubmittedFormIdsForStudent(session.user.id, [event.linkedFormId])
      : new Set<string>();

  return NextResponse.json(
    { event: toAcademicCalendarEventDto(event, { submittedFormIds }) },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * PATCH /api/calendar/[id] — Update a single AcademicCalendarEvent. ADMIN & STAFF only.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireScope("calendar:manage");
  const { id } = await params;
  const input = calendarEventUpdateSchema.parse(await readJson(req));

  const existing = await prisma.academicCalendarEvent.findUnique({
    where: { id },
  });
  if (!existing) throw notFound("Academic calendar event not found");

  const nextAcademicYear = input.academicYear ?? existing.academicYear;
  const nextCategory = input.category ?? existing.category;
  const nextTitleEn = input.titleEn ?? existing.titleEn;
  const nextTitleAr = input.titleAr ?? existing.titleAr;
  const nextStartIso = input.startDate ?? formatDateOnlyUtc(existing.startDate);
  const nextEndIso = input.endDate ?? formatDateOnlyUtc(existing.endDate);
  const nextResumeIso =
    input.resumeDate !== undefined
      ? input.resumeDate
      : existing.resumeDate
        ? formatDateOnlyUtc(existing.resumeDate)
        : null;

  if (nextEndIso < nextStartIso) {
    throw badRequest("endDate must be on or after startDate");
  }
  if (nextResumeIso && nextResumeIso < nextEndIso) {
    throw badRequest("resumeDate must be on or after endDate");
  }

  const startRange = input.startDate ? getRiyadhDateRange(input.startDate) : null;
  const endRange = input.endDate ? getRiyadhDateRange(input.endDate) : null;
  const resumeRange =
    input.resumeDate !== undefined && input.resumeDate !== null
      ? getRiyadhDateRange(input.resumeDate)
      : null;

  if (
    (input.startDate && !startRange) ||
    (input.endDate && !endRange) ||
    (input.resumeDate && !resumeRange)
  ) {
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

  const nextDedupKey = buildCalendarDedupKey({
    startDate: nextStartIso,
    category: nextCategory,
    titleEn: nextTitleEn,
    titleAr: nextTitleAr,
  });

  if (nextAcademicYear !== existing.academicYear || nextDedupKey !== existing.dedupKey) {
    const duplicate = await prisma.academicCalendarEvent.findUnique({
      where: {
        academicYear_dedupKey: {
          academicYear: nextAcademicYear,
          dedupKey: nextDedupKey,
        },
      },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== id) {
      throw conflict("Another event with the same date, category, and title already exists for this academic year");
    }
  }

  const updated = await prisma.academicCalendarEvent.update({
    where: { id },
    data: {
      ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
      ...(input.termId !== undefined ? { termId: input.termId } : {}),
      dedupKey: nextDedupKey,
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.titleEn !== undefined ? { titleEn: input.titleEn } : {}),
      ...(input.titleAr !== undefined ? { titleAr: input.titleAr } : {}),
      ...(input.descriptionEn !== undefined ? { descriptionEn: input.descriptionEn } : {}),
      ...(input.descriptionAr !== undefined ? { descriptionAr: input.descriptionAr } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(startRange ? { startDate: startRange.dateOnlyUtc } : {}),
      ...(endRange ? { endDate: endRange.dateOnlyUtc } : {}),
      ...(input.resumeDate !== undefined
        ? { resumeDate: resumeRange ? resumeRange.dateOnlyUtc : null }
        : {}),
      ...(input.hijriLabel !== undefined ? { hijriLabel: input.hijriLabel } : {}),
      ...(input.suggestedTransportAction !== undefined
        ? { suggestedTransportAction: input.suggestedTransportAction }
        : {}),
      ...(input.linkedFormId !== undefined ? { linkedFormId: input.linkedFormId } : {}),
      ...(input.actionUrl !== undefined ? { actionUrl: input.actionUrl } : {}),
      ...(input.actionLabelEn !== undefined ? { actionLabelEn: input.actionLabelEn } : {}),
      ...(input.actionLabelAr !== undefined ? { actionLabelAr: input.actionLabelAr } : {}),
      ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
    },
    include: calendarEventInclude,
  });

  return NextResponse.json({ event: toAcademicCalendarEventDto(updated) });
});

/**
 * DELETE /api/calendar/[id] — Delete a single AcademicCalendarEvent. ADMIN & STAFF only.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireScope("calendar:manage");
  const { id } = await params;

  const existing = await prisma.academicCalendarEvent.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) throw notFound("Academic calendar event not found");

  await prisma.academicCalendarEvent.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
