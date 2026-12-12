import { NextResponse } from "next/server";
import { badRequest, handle, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { createStudentsBulk, MAX_BULK_ROWS } from "@/lib/server/create-students";

/**
 * POST /api/students/bulk — create many students from cleaned upload rows (ADMIN, STAFF).
 *
 * Body: `{ "rows": [ { arabicName, englishName, universityId, nationality, phone,
 * passportNumber, residencyNumber, arrivalDate?, roomNumber?, residenceStatus?, password? } ] }`
 * (lib/students-import.ts converts a CSV into this shape). Rows that are incomplete, invalid,
 * repeated within the upload or already registered are skipped with their reasons; the rest are
 * created. Up to MAX_BULK_ROWS rows per request.
 *
 * Response: `{ created: number, skipped: [{ row, universityId, reasons }] }`, where `row` is the
 * 1-based index in `rows`.
 */
export const POST = handle(async (req: Request) => {
  await requireScope("students:manage");
  const { rows } = await readJson(req);
  if (!Array.isArray(rows)) throw badRequest("rows: must be an array");
  if (rows.length === 0) throw badRequest("rows: no rows to import");
  if (rows.length > MAX_BULK_ROWS) {
    throw badRequest(`rows: at most ${MAX_BULK_ROWS} per upload; split the file`);
  }
  const { created, skipped } = await createStudentsBulk(rows);
  return NextResponse.json({ created: created.length, skipped }, { status: 200 });
});
