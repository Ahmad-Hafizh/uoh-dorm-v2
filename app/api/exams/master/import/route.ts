import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, handle } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { ensureDefaultTransportSetup } from "@/lib/server/transport-config";
import { resolveTargetTerm } from "@/lib/server/exams";
import {
  classifyExamImportPreview,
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
  const session = await requireScope("transport:manage");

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
    const existing = await prisma.examMasterEntry.findMany({
      where: { termId: term.id },
      select: { normalizedCourseCode: true, slotType: true },
    });
    const existingKeys = new Set(
      existing.map((e) => `${e.normalizedCourseCode}|${e.slotType}`),
    );
    const classified = classifyExamImportPreview(parsed.validRows, existingKeys);

    return NextResponse.json({
      previewOnly: true,
      term: { id: term.id, code: term.code, nameEn: term.nameEn, nameAr: term.nameAr },
      validRows: classified.rows,
      errors: parsed.errors,
      newCount: classified.newCount,
      updateCount: classified.updateCount,
      summary: {
        ...parsed.summary,
        newCount: classified.newCount,
        updateCount: classified.updateCount,
      },
    });
  }

  if (parsed.validRows.length === 0) {
    return NextResponse.json(
      {
        previewOnly: false,
        importedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        totalProcessed: 0,
        errors: parsed.errors,
        summary: parsed.summary,
        detail: parsed.errors[0]?.message ?? "No valid rows to import",
      },
      { status: 422 },
    );
  }

  const validZoneIds = new Set(setup.zones.map((z) => z.id));
  const preparedRows = parsed.validRows.map((row) => {
    const dateRange = getRiyadhDateRange(row.examDate);
    if (!dateRange) {
      throw badRequest(`Invalid examDate "${row.examDate}" on row ${row.rowNumber}`);
    }
    const safeZoneId = row.zoneId && validZoneIds.has(row.zoneId) ? row.zoneId : null;
    return {
      key: `${row.normalizedCourseCode}|${row.slotType}`,
      row,
      examDateUtc: dateRange.dateOnlyUtc,
      zoneId: safeZoneId,
    };
  });

  const UPDATE_BATCH_SIZE = 250;

  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.examMasterEntry.findMany({
        where: { termId: term.id },
        select: { id: true, normalizedCourseCode: true, slotType: true },
      });

      const existingIdByKey = new Map(
        existing.map((e) => [`${e.normalizedCourseCode}|${e.slotType}`, e.id]),
      );

      const toCreate: Array<{
        termId: string;
        normalizedCourseCode: string;
        courseCode: string;
        courseNameEn: string | null;
        courseNameAr: string | null;
        faculty: string | null;
        slotType: "REGULAR" | "TAARUDH";
        examDate: Date;
        startMinute: number;
        endMinute: number;
        isOnline: boolean;
        building: string | null;
        room: string | null;
        zoneId: string | null;
        notes: string | null;
        createdById: string;
      }> = [];

      const toUpdate: Array<{
        id: string;
        courseCode: string;
        courseNameEn: string | null;
        courseNameAr: string | null;
        faculty: string | null;
        examDate: string; // YYYY-MM-DD cast to ::date
        startMinute: number;
        endMinute: number;
        isOnline: boolean;
        building: string | null;
        room: string | null;
        zoneId: string | null;
        notes: string | null;
      }> = [];

      for (const item of preparedRows) {
        const existingId = existingIdByKey.get(item.key);
        if (existingId) {
          toUpdate.push({
            id: existingId,
            courseCode: item.row.courseCode,
            courseNameEn: item.row.courseNameEn,
            courseNameAr: item.row.courseNameAr,
            faculty: item.row.faculty,
            examDate: item.row.examDate,
            startMinute: item.row.startMinute,
            endMinute: item.row.endMinute,
            isOnline: item.row.isOnline,
            building: item.row.building,
            room: item.row.room,
            zoneId: item.zoneId,
            notes: item.row.notes,
          });
        } else {
          toCreate.push({
            termId: term.id,
            normalizedCourseCode: item.row.normalizedCourseCode,
            courseCode: item.row.courseCode,
            courseNameEn: item.row.courseNameEn,
            courseNameAr: item.row.courseNameAr,
            faculty: item.row.faculty,
            slotType: item.row.slotType,
            examDate: item.examDateUtc,
            startMinute: item.row.startMinute,
            endMinute: item.row.endMinute,
            isOnline: item.row.isOnline,
            building: item.row.building,
            room: item.row.room,
            zoneId: item.zoneId,
            notes: item.row.notes,
            createdById: session.user.id,
          });
        }
      }

      let createdCount = 0;
      if (toCreate.length > 0) {
        const created = await tx.examMasterEntry.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        createdCount = created.count;
      }

      // Single-round-trip parameterized batch UPDATE per 250 rows (preserves existing ExamMasterEntry.id)
      for (let i = 0; i < toUpdate.length; i += UPDATE_BATCH_SIZE) {
        const chunk = toUpdate.slice(i, i + UPDATE_BATCH_SIZE);
        const values = Prisma.join(
          chunk.map(
            (u) =>
              Prisma.sql`(
                ${u.id}::text,
                ${u.courseCode}::text,
                ${u.courseNameEn}::text,
                ${u.courseNameAr}::text,
                ${u.faculty}::text,
                ${u.examDate}::date,
                ${u.startMinute}::integer,
                ${u.endMinute}::integer,
                ${u.isOnline}::boolean,
                ${u.building}::text,
                ${u.room}::text,
                ${u.zoneId}::text,
                ${u.notes}::text
              )`,
          ),
        );

        await tx.$executeRaw`
          UPDATE "exam_master_entry" AS e
          SET
            "courseCode" = v."courseCode",
            "courseNameEn" = v."courseNameEn",
            "courseNameAr" = v."courseNameAr",
            "faculty" = v."faculty",
            "examDate" = v."examDate",
            "startMinute" = v."startMinute",
            "endMinute" = v."endMinute",
            "isOnline" = v."isOnline",
            "building" = v."building",
            "room" = v."room",
            "zoneId" = v."zoneId",
            "notes" = v."notes",
            "updatedAt" = NOW()
          FROM (
            VALUES ${values}
          ) AS v(
            "id",
            "courseCode",
            "courseNameEn",
            "courseNameAr",
            "faculty",
            "examDate",
            "startMinute",
            "endMinute",
            "isOnline",
            "building",
            "room",
            "zoneId",
            "notes"
          )
          WHERE e."id" = v."id"
        `;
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
    importedCount: result.totalProcessed,
    createdCount: result.createdCount,
    updatedCount: result.updatedCount,
    totalProcessed: result.totalProcessed,
    errors: parsed.errors,
    summary: parsed.summary,
  });
});
