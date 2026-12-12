import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import {
  buildCalendarDedupKey,
  calendarBulkImportRowSchema,
  type AcademicCalendarCategoryValue,
} from "@/lib/calendar/calendar-validation";
import {
  classifyCalendarImportPreview,
  MAX_CALENDAR_IMPORT_BYTES,
  MAX_CALENDAR_IMPORT_ROWS,
  parseCalendarUpload,
  type CalendarImportRowError,
  type ParsedCalendarImportRow,
} from "@/lib/server/calendar-import";

const jsonImportBodySchema = z.object({
  rows: z.array(z.unknown()).min(1, "rows must contain at least one item").max(MAX_CALENDAR_IMPORT_ROWS),
  previewOnly: z.boolean().optional().default(false),
});

function emptyCategoryCounts(): Record<AcademicCalendarCategoryValue, number> {
  return {
    HOLIDAY: 0,
    DEADLINE: 0,
    EXAM_PERIOD: 0,
    MILESTONE: 0,
    DORM_EVENT: 0,
  };
}

/**
 * POST /api/calendar/import — Smart Import AcademicCalendarEvent rows.
 * Supports two input modes (ADMIN & STAFF only):
 * 1. `multipart/form-data`: `file` (`.xlsx`/`.csv`, <= 5 MB, <= 1,000 rows), `previewOnly=true|false`
 * 2. `application/json`: `{ rows: [...], previewOnly?: boolean }` (used by UoH Fetch Preview Confirm Import)
 */
export const POST = handle(async (req: Request) => {
  const session = await requireScope("calendar:manage");
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();

  const terms = await prisma.academicTerm.findMany({
    select: { id: true, code: true, nameEn: true, nameAr: true },
  });
  const validTermIds = new Set(terms.map((t) => t.id));

  let previewOnly = false;
  let validRows: ParsedCalendarImportRow[] = [];
  let errors: CalendarImportRowError[] = [];
  let summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    byCategory: Record<AcademicCalendarCategoryValue, number>;
  };

  if (ct.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw badRequest("file field is required");
    }
    if (file.size > MAX_CALENDAR_IMPORT_BYTES) {
      throw badRequest("File exceeds maximum size of 5 MB");
    }

    const previewOnlyRaw = formData.get("previewOnly");
    previewOnly =
      typeof previewOnlyRaw === "string" && previewOnlyRaw.trim().toLowerCase() === "true";

    const buffer = new Uint8Array(await file.arrayBuffer());
    const parsed = await parseCalendarUpload(buffer, file.name || "calendar.xlsx", terms);
    validRows = parsed.validRows;
    errors = parsed.errors;
    summary = parsed.summary;
  } else if (ct.includes("application/json")) {
    const body = jsonImportBodySchema.parse(await readJson(req));
    previewOnly = body.previewOnly;

    const seenKeys = new Map<string, number>();
    const byCategory = emptyCategoryCounts();

    body.rows.forEach((rawRow, idx) => {
      const rowNumber = idx + 1;
      const validated = calendarBulkImportRowSchema.safeParse(rawRow);
      if (!validated.success) {
        const titleHint =
          rawRow && typeof rawRow === "object"
            ? String(
                (rawRow as Record<string, unknown>).titleEn ??
                  (rawRow as Record<string, unknown>).titleAr ??
                  "",
              ).trim() || undefined
            : undefined;
        errors.push({
          rowNumber,
          ...(titleHint ? { title: titleHint } : {}),
          message: validated.error.issues
            .map((i) => `${i.path.join(".") || "row"}: ${i.message}`)
            .join("; "),
        });
        return;
      }

      const d = validated.data;
      let resolvedTermId: string | null = d.termId && validTermIds.has(d.termId) ? d.termId : null;
      if (!resolvedTermId && d.termName) {
        const needle = d.termName.trim().toLowerCase();
        const foundTerm = terms.find(
          (t) =>
            t.code.toLowerCase() === needle ||
            t.nameEn.toLowerCase() === needle ||
            t.nameAr.toLowerCase() === needle,
        );
        resolvedTermId = foundTerm?.id ?? null;
      }

      const dedupKey =
        d.dedupKey && d.dedupKey.trim().length > 0
          ? d.dedupKey.trim().slice(0, 120)
          : buildCalendarDedupKey({
              startDate: d.startDate,
              category: d.category,
              titleEn: d.titleEn,
              titleAr: d.titleAr,
            });

      const compositeKey = `${d.academicYear}|${dedupKey}`;
      const prevRow = seenKeys.get(compositeKey);
      if (prevRow !== undefined) {
        errors.push({
          rowNumber,
          title: d.titleEn,
          message: `Duplicate event (${d.startDate}, ${d.titleEn}) already seen on row ${prevRow}`,
        });
        return;
      }
      seenKeys.set(compositeKey, rowNumber);
      byCategory[d.category]++;

      validRows.push({
        rowNumber,
        academicYear: d.academicYear,
        termId: resolvedTermId,
        termName: d.termName ?? null,
        dedupKey,
        category: d.category,
        titleEn: d.titleEn,
        titleAr: d.titleAr,
        descriptionEn: d.descriptionEn ?? null,
        descriptionAr: d.descriptionAr ?? null,
        startDate: d.startDate,
        endDate: d.endDate,
        resumeDate: d.resumeDate ?? null,
        location: d.location ?? null,
        hijriLabel: d.hijriLabel ?? null,
        suggestedTransportAction: d.suggestedTransportAction,
        actionUrl: d.actionUrl ?? null,
        actionLabelEn: d.actionLabelEn ?? null,
        actionLabelAr: d.actionLabelAr ?? null,
        isPublished: d.isPublished,
      });
    });

    summary = {
      totalRows: body.rows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      byCategory,
    };
  } else {
    throw badRequest("Content-Type must be multipart/form-data or application/json");
  }

  const academicYears = [...new Set(validRows.map((r) => r.academicYear))];

  if (previewOnly) {
    const existing =
      academicYears.length > 0
        ? await prisma.academicCalendarEvent.findMany({
            where: { academicYear: { in: academicYears } },
            select: { academicYear: true, dedupKey: true },
          })
        : [];
    const existingKeys = new Set(existing.map((e) => `${e.academicYear}|${e.dedupKey}`));
    const classified = classifyCalendarImportPreview(validRows, existingKeys);

    return NextResponse.json({
      previewOnly: true,
      validRows: classified.rows,
      errors,
      newCount: classified.newCount,
      updateCount: classified.updateCount,
      summary: {
        ...summary,
        newCount: classified.newCount,
        updateCount: classified.updateCount,
      },
    });
  }

  if (validRows.length === 0) {
    return NextResponse.json(
      {
        previewOnly: false,
        createdCount: 0,
        updatedCount: 0,
        totalProcessed: 0,
        errors,
        summary,
        detail: errors[0]?.message ?? "No valid rows to import",
      },
      { status: 422 },
    );
  }

  const preparedRows = validRows.map((row) => {
    const startRange = getRiyadhDateRange(row.startDate);
    const endRange = getRiyadhDateRange(row.endDate);
    const resumeRange = row.resumeDate ? getRiyadhDateRange(row.resumeDate) : null;
    if (!startRange || !endRange || (row.resumeDate && !resumeRange)) {
      throw badRequest(`Invalid calendar date on row ${row.rowNumber}`);
    }
    const safeTermId = row.termId && validTermIds.has(row.termId) ? row.termId : null;
    return {
      key: `${row.academicYear}|${row.dedupKey}`,
      row,
      termId: safeTermId,
      startDateUtc: startRange.dateOnlyUtc,
      endDateUtc: endRange.dateOnlyUtc,
      resumeDateUtc: resumeRange ? resumeRange.dateOnlyUtc : null,
    };
  });

  const UPDATE_CHUNK_SIZE = 20;

  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.academicCalendarEvent.findMany({
        where: { academicYear: { in: academicYears } },
        select: { id: true, academicYear: true, dedupKey: true },
      });

      const existingIdByKey = new Map(
        existing.map((e) => [`${e.academicYear}|${e.dedupKey}`, e.id]),
      );

      const toCreate: Array<{
        academicYear: string;
        termId: string | null;
        dedupKey: string;
        category: AcademicCalendarCategoryValue;
        titleEn: string;
        titleAr: string;
        descriptionEn: string | null;
        descriptionAr: string | null;
        location: string | null;
        startDate: Date;
        endDate: Date;
        resumeDate: Date | null;
        hijriLabel: string | null;
        suggestedTransportAction: ParsedCalendarImportRow["suggestedTransportAction"];
        actionUrl: string | null;
        actionLabelEn: string | null;
        actionLabelAr: string | null;
        isPublished: boolean;
        createdById: string;
      }> = [];

      const toUpdate: Array<{
        id: string;
        termId: string | null;
        category: AcademicCalendarCategoryValue;
        titleEn: string;
        titleAr: string;
        descriptionEn: string | null;
        descriptionAr: string | null;
        location: string | null;
        startDate: Date;
        endDate: Date;
        resumeDate: Date | null;
        hijriLabel: string | null;
        suggestedTransportAction: ParsedCalendarImportRow["suggestedTransportAction"];
        actionUrl: string | null;
        actionLabelEn: string | null;
        actionLabelAr: string | null;
        isPublished: boolean;
      }> = [];

      for (const item of preparedRows) {
        const existingId = existingIdByKey.get(item.key);
        if (existingId) {
          toUpdate.push({
            id: existingId,
            termId: item.termId,
            category: item.row.category,
            titleEn: item.row.titleEn,
            titleAr: item.row.titleAr,
            descriptionEn: item.row.descriptionEn,
            descriptionAr: item.row.descriptionAr,
            location: item.row.location,
            startDate: item.startDateUtc,
            endDate: item.endDateUtc,
            resumeDate: item.resumeDateUtc,
            hijriLabel: item.row.hijriLabel,
            suggestedTransportAction: item.row.suggestedTransportAction,
            actionUrl: item.row.actionUrl,
            actionLabelEn: item.row.actionLabelEn,
            actionLabelAr: item.row.actionLabelAr,
            isPublished: item.row.isPublished,
          });
        } else {
          toCreate.push({
            academicYear: item.row.academicYear,
            termId: item.termId,
            dedupKey: item.row.dedupKey,
            category: item.row.category,
            titleEn: item.row.titleEn,
            titleAr: item.row.titleAr,
            descriptionEn: item.row.descriptionEn,
            descriptionAr: item.row.descriptionAr,
            location: item.row.location,
            startDate: item.startDateUtc,
            endDate: item.endDateUtc,
            resumeDate: item.resumeDateUtc,
            hijriLabel: item.row.hijriLabel,
            suggestedTransportAction: item.row.suggestedTransportAction,
            actionUrl: item.row.actionUrl,
            actionLabelEn: item.row.actionLabelEn,
            actionLabelAr: item.row.actionLabelAr,
            isPublished: item.row.isPublished,
            createdById: session.user.id,
          });
        }
      }

      let createdCount = 0;
      if (toCreate.length > 0) {
        const created = await tx.academicCalendarEvent.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        createdCount = created.count;
      }

      for (let i = 0; i < toUpdate.length; i += UPDATE_CHUNK_SIZE) {
        const chunk = toUpdate.slice(i, i + UPDATE_CHUNK_SIZE);
        await Promise.all(
          chunk.map((u) =>
            tx.academicCalendarEvent.update({
              where: { id: u.id },
              data: {
                termId: u.termId,
                category: u.category,
                titleEn: u.titleEn,
                titleAr: u.titleAr,
                descriptionEn: u.descriptionEn,
                descriptionAr: u.descriptionAr,
                location: u.location,
                startDate: u.startDate,
                endDate: u.endDate,
                resumeDate: u.resumeDate,
                hijriLabel: u.hijriLabel,
                suggestedTransportAction: u.suggestedTransportAction,
                actionUrl: u.actionUrl,
                actionLabelEn: u.actionLabelEn,
                actionLabelAr: u.actionLabelAr,
                isPublished: u.isPublished,
              },
            }),
          ),
        );
      }

      const updatedCount = toUpdate.length;
      return {
        createdCount,
        updatedCount,
        totalProcessed: createdCount + updatedCount,
      };
    },
    { maxWait: 10000, timeout: 30000 },
  );

  return NextResponse.json({
    previewOnly: false,
    createdCount: result.createdCount,
    updatedCount: result.updatedCount,
    totalProcessed: result.totalProcessed,
    errors,
    summary,
  });
});
