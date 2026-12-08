import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, requireRole } from "@/lib/server/http";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { ensureDefaultTransportSetup } from "@/lib/server/transport-config";
import { resolveTargetTerm } from "@/lib/server/exams";
import {
  MAX_EXAM_IMPORT_BYTES,
  parseExamMasterUpload,
} from "@/lib/server/exam-import";

/**
 * POST /api/exams/master/import — Bulk import ExamMasterEntry rows from `.xlsx` or `.csv`.
 * Accepts `multipart/form-data` with fields:
 * - `file`: File (`.xlsx` or `.csv`, <= 5 MB, <= 2000 rows)
 * - `termId`: optional academic term UUID (defaults to active term)
 * - `previewOnly`: `"true"` to validate & preview without writing to DB; `"false"` (default) to upsert atomically.
 * ADMIN & STAFF only.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("ADMIN", "STAFF");

  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("multipart/form-data")) {
    throw badRequest("Content-Type must be multipart/form-data");
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw badRequest("file field is required");
  }
  if (file.size > MAX_EXAM_IMPORT_BYTES) {
    throw badRequest("File exceeds maximum size of 5 MB");
  }

  const termIdRaw = formData.get("termId");
  const termId = typeof termIdRaw === "string" && termIdRaw.trim() ? termIdRaw.trim() : null;
  const previewOnlyRaw = formData.get("previewOnly");
  const previewOnly =
    typeof previewOnlyRaw === "string" && previewOnlyRaw.trim().toLowerCase() === "true";

  const [term, setup] = await Promise.all([
    resolveTargetTerm(termId),
    ensureDefaultTransportSetup(),
  ]);
  if (!term) {
    throw badRequest("No active academic term found");
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const parsed = await parseExamMasterUpload(buffer, file.name || "upload.xlsx", setup.zones);

  if (previewOnly) {
    return NextResponse.json({
      previewOnly: true,
      term: { id: term.id, code: term.code, nameEn: term.nameEn, nameAr: term.nameAr },
      validRows: parsed.validRows,
      errors: parsed.errors,
      summary: parsed.summary,
    });
  }

  if (parsed.validRows.length === 0) {
    return NextResponse.json(
      {
        previewOnly: false,
        importedCount: 0,
        errors: parsed.errors,
        summary: parsed.summary,
        detail: parsed.errors[0]?.message ?? "No valid rows to import",
      },
      { status: 422 },
    );
  }

  await prisma.$transaction(async (tx) => {
    for (const row of parsed.validRows) {
      const dateRange = getRiyadhDateRange(row.examDate)!;
      await tx.examMasterEntry.upsert({
        where: {
          termId_normalizedCourseCode_slotType: {
            termId: term.id,
            normalizedCourseCode: row.normalizedCourseCode,
            slotType: row.slotType,
          },
        },
        create: {
          termId: term.id,
          normalizedCourseCode: row.normalizedCourseCode,
          courseCode: row.courseCode,
          courseNameEn: row.courseNameEn,
          courseNameAr: row.courseNameAr,
          faculty: row.faculty,
          slotType: row.slotType,
          examDate: dateRange.dateOnlyUtc,
          startMinute: row.startMinute,
          endMinute: row.endMinute,
          isOnline: row.isOnline,
          building: row.building,
          room: row.room,
          zoneId: row.zoneId,
          notes: row.notes,
          createdById: session.user.id,
        },
        update: {
          courseCode: row.courseCode,
          courseNameEn: row.courseNameEn,
          courseNameAr: row.courseNameAr,
          faculty: row.faculty,
          examDate: dateRange.dateOnlyUtc,
          startMinute: row.startMinute,
          endMinute: row.endMinute,
          isOnline: row.isOnline,
          building: row.building,
          room: row.room,
          zoneId: row.zoneId,
          notes: row.notes,
        },
      });
    }
  });

  return NextResponse.json({
    previewOnly: false,
    importedCount: parsed.validRows.length,
    errors: parsed.errors,
    summary: parsed.summary,
  });
});
