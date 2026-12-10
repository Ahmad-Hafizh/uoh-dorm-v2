import { randomUUID } from "node:crypto";
import prisma from "@/lib/prisma";
import type { Form, FormSubmission } from "@/prisma/generated/prisma/client";
import { fieldsOf, type AnswerValue } from "@/lib/forms/fields";
import type { StudentPrefillProfile } from "@/lib/forms/prefill";
import { DEFAULT_RADIUS, radiusOf } from "@/lib/forms/geo";
import { scheduleState } from "@/lib/forms/schedule";
import { formatUniversityId } from "@/lib/university-id";
import { buildExcelBuffer } from "@/lib/excel";

// Short per-instance cache for public reads (page load, location check, submit).
// Staleness is safe: the atomic SQL insert re-checks location, radius, draft, and opening hours,
// and admin writes invalidate the cache immediately on this instance.
const FORM_TTL_MS = 10_000;
const formCache = new Map<string, { form: Form | null; until: number }>();

export function invalidateFormCache(id: string) {
  formCache.delete(id);
}

export async function findPublicForm(id: string): Promise<Form | null> {
  if (!id || id.length > 64) return null;
  const hit = formCache.get(id);
  if (hit && hit.until > Date.now()) return hit.form;
  const form = await prisma.form.findUnique({ where: { id } });
  if (formCache.size > 500) formCache.clear();
  formCache.set(id, { form, until: Date.now() + FORM_TTL_MS });
  return form;
}

export type StudentSnapshot = {
  studentId: string;
  universityId: string;
  studentName: string;
  studentArabicName: string | null;
  studentPhone: string | null;
  studentNationality: string | null;
  studentResidence: string | null;
  studentRoom: string | null;
  studentProgram: string | null;
};

/**
 * Resolves a registered dorm student by normalized universityId (digits only).
 * Returns null if no matching active (non-banned) student exists.
 */
export async function resolveDormStudent(universityId: string): Promise<StudentSnapshot | null> {
  const user = await prisma.user.findFirst({
    where: {
      universityId,
      role: "STUDENT",
      OR: [{ banned: false }, { banned: null }],
      student: { isNot: null },
    },
    include: {
      student: {
        include: {
          program: { select: { nameEn: true, nameAr: true } },
        },
      },
    },
  });

  if (!user || !user.student || !user.universityId) return null;
  const s = user.student;

  return {
    studentId: s.userId,
    universityId: user.universityId,
    studentName: user.name,
    studentArabicName: s.arabicName ?? null,
    studentPhone: s.phone ?? null,
    studentNationality: s.nationality ?? null,
    studentResidence: s.residenceStatus,
    studentRoom:
      s.residenceStatus === "INSIDE_SAKAN"
        ? s.roomNumber ?? null
        : s.address ?? null,
    studentProgram: s.program?.nameEn ?? s.program?.nameAr ?? null,
  };
}

/**
 * Loads the signed-in student's own profile snapshot for auto-filling and locking
 * identity/profile custom fields on /f/[id]. Strictly scoped to `userId`.
 */
export async function resolveStudentPrefillProfile(
  userId: string,
): Promise<StudentPrefillProfile | null> {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      role: "STUDENT",
      OR: [{ banned: false }, { banned: null }],
      student: { isNot: null },
    },
    include: {
      student: {
        include: {
          program: { select: { nameEn: true, nameAr: true } },
          documents: {
            where: {
              isCurrent: true,
              documentType: { code: { in: ["PASSPORT", "RESIDENCY"] } },
            },
            select: {
              number: true,
              expiresAt: true,
              fileId: true,
              documentType: { select: { code: true } },
            },
          },
        },
      },
    },
  });

  if (!user || !user.student || !user.universityId) return null;
  const s = user.student;

  const passportDoc = s.documents.find((d) => d.documentType?.code === "PASSPORT") ?? null;
  const residencyDoc = s.documents.find((d) => d.documentType?.code === "RESIDENCY") ?? null;
  const toIsoDate = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

  return {
    universityId: user.universityId,
    name: user.name,
    arabicName: s.arabicName ?? null,
    email: user.email ?? null,
    phone: s.phone ?? null,
    nationality: s.nationality ?? null,
    program: s.program?.nameEn ?? null,
    programAr: s.program?.nameAr ?? null,
    academicYear: s.academicYear ?? null,
    residenceStatus: s.residenceStatus ?? null,
    room: s.roomNumber ?? null,
    address: s.address ?? null,
    arrivalDate: toIsoDate(s.arrivalDate),
    passportNumber: passportDoc?.number ?? null,
    passportExpiry: toIsoDate(passportDoc?.expiresAt),
    passportFileId: passportDoc?.fileId ?? null,
    iqomahNumber: residencyDoc?.number ?? null,
    iqomahExpiry: toIsoDate(residencyDoc?.expiresAt),
    iqomahFileId: residencyDoc?.fileId ?? null,
  };
}

export type InsertOutcome =
  | "inserted"
  | "replayed"
  | "duplicate"
  | "deviceUsed"
  | "closed"
  | "full"
  | "formChanged";

/**
 * Records a form submission in one atomic conditional SQL statement:
 *  - Form must be published (`draft = false`)
 *  - Form must be within its opening window using the DB clock (`now()`)
 *  - Form's geofence settings must still match what was verified
 *  - Atomic maxResponses quota check (serializing via row lock on `form` when maxResponses is set)
 *  - Unique (formId, universityId), unique (formId, deviceId) when enabled, and unique submissionId
 */
export async function insertFormSubmission(
  form: Pick<
    Form,
    "id" | "useLocation" | "latitude" | "longitude" | "radius" | "onePerDevice" | "maxResponses"
  >,
  student: StudentSnapshot,
  payload: {
    answers: Record<string, AnswerValue>;
    position: { latitude: number; longitude: number; accuracy: number } | null;
    deviceId: string;
    submissionId: string;
  },
): Promise<InsertOutcome> {
  const rowId = randomUUID();
  const device = form.onePerDevice ? payload.deviceId : null;
  const answersJson = JSON.stringify(payload.answers);
  const p = payload.position;

  const runInsert = async (db: Pick<typeof prisma, "$queryRaw">): Promise<Array<{ id: string }>> => {
    if (form.useLocation && p && form.latitude !== null && form.longitude !== null) {
      const r = radiusOf(form);
      return db.$queryRaw<Array<{ id: string }>>`
        INSERT INTO "form_submission" (
          "id", "formId", "studentId", "universityId",
          "studentName", "studentArabicName", "studentPhone", "studentNationality",
          "studentResidence", "studentRoom", "studentProgram",
          "answers", "latitude", "longitude", "accuracy",
          "deviceId", "submissionId", "isManual"
        )
        SELECT
          ${rowId}, ${form.id}, ${student.studentId}, ${student.universityId},
          ${student.studentName}, ${student.studentArabicName}, ${student.studentPhone}, ${student.studentNationality},
          ${student.studentResidence}, ${student.studentRoom}, ${student.studentProgram},
          ${answersJson}::jsonb, ${p.latitude}, ${p.longitude}, ${p.accuracy},
          ${device}, ${payload.submissionId}, false
        FROM "form"
        WHERE "id" = ${form.id}
          AND "draft" = false
          AND "useLocation" = true
          AND "latitude" = ${form.latitude}
          AND "longitude" = ${form.longitude}
          AND COALESCE("radius", ${DEFAULT_RADIUS}) = ${r}
          AND ("opensAt" IS NULL OR "opensAt" <= now())
          AND ("closesAt" IS NULL OR "closesAt" >= now())
          AND (
            "maxResponses" IS NULL
            OR (SELECT COUNT(*)::int FROM "form_submission" WHERE "formId" = ${form.id}) < "maxResponses"
          )
        ON CONFLICT DO NOTHING
        RETURNING "id"
      `;
    }
    return db.$queryRaw<Array<{ id: string }>>`
      INSERT INTO "form_submission" (
        "id", "formId", "studentId", "universityId",
        "studentName", "studentArabicName", "studentPhone", "studentNationality",
        "studentResidence", "studentRoom", "studentProgram",
        "answers", "deviceId", "submissionId", "isManual"
      )
      SELECT
        ${rowId}, ${form.id}, ${student.studentId}, ${student.universityId},
        ${student.studentName}, ${student.studentArabicName}, ${student.studentPhone}, ${student.studentNationality},
        ${student.studentResidence}, ${student.studentRoom}, ${student.studentProgram},
        ${answersJson}::jsonb, ${device}, ${payload.submissionId}, false
      FROM "form"
      WHERE "id" = ${form.id}
        AND "draft" = false
        AND "useLocation" = false
        AND ("opensAt" IS NULL OR "opensAt" <= now())
        AND ("closesAt" IS NULL OR "closesAt" >= now())
        AND (
          "maxResponses" IS NULL
          OR (SELECT COUNT(*)::int FROM "form_submission" WHERE "formId" = ${form.id}) < "maxResponses"
        )
      ON CONFLICT DO NOTHING
      RETURNING "id"
    `;
  };

  let inserted: Array<{ id: string }>;
  if (form.maxResponses !== null) {
    inserted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "form" WHERE "id" = ${form.id} FOR UPDATE`;
      return runInsert(tx);
    });
  } else {
    inserted = await runInsert(prisma);
  }

  if (inserted.length > 0) return "inserted";

  // Determine the exact reason nothing was written.
  const [bySubmission, byStudent, byDevice, current, currentCount] = await Promise.all([
    prisma.formSubmission.findUnique({
      where: { submissionId: payload.submissionId },
      select: { id: true, formId: true, universityId: true },
    }),
    prisma.formSubmission.findUnique({
      where: { formId_universityId: { formId: form.id, universityId: student.universityId } },
      select: { id: true },
    }),
    device
      ? prisma.formSubmission.findUnique({
          where: { formId_deviceId: { formId: form.id, deviceId: device } },
          select: { id: true },
        })
      : Promise.resolve(null),
    prisma.form.findUnique({ where: { id: form.id } }),
    prisma.formSubmission.count({ where: { formId: form.id } }),
  ]);

  if (
    bySubmission &&
    bySubmission.formId === form.id &&
    bySubmission.universityId === student.universityId
  ) {
    return "replayed";
  }
  if (byStudent) return "duplicate";
  if (byDevice) return "deviceUsed";

  const now = Date.now();
  if (
    !current ||
    current.draft ||
    (current.opensAt && current.opensAt.getTime() > now) ||
    (current.closesAt && current.closesAt.getTime() < now)
  ) {
    return "closed";
  }
  if (current.maxResponses !== null && currentCount >= current.maxResponses) {
    return "full";
  }
  return "formChanged";
}

/**
 * Records a manual submission entered by staff/admin.
 * Bypasses location, schedule, and device guards, but enforces unique (formId, universityId).
 */
export async function insertManualSubmission(
  formId: string,
  student: StudentSnapshot,
  answers: Record<string, AnswerValue>,
  addedById: string,
): Promise<"inserted" | "duplicate"> {
  const rowId = randomUUID();
  const submissionId = randomUUID();
  const answersJson = JSON.stringify(answers);

  const inserted = await prisma.$queryRaw<Array<{ id: string }>>`
    INSERT INTO "form_submission" (
      "id", "formId", "studentId", "universityId",
      "studentName", "studentArabicName", "studentPhone", "studentNationality",
      "studentResidence", "studentRoom", "studentProgram",
      "answers", "submissionId", "isManual", "addedById"
    )
    VALUES (
      ${rowId}, ${formId}, ${student.studentId}, ${student.universityId},
      ${student.studentName}, ${student.studentArabicName}, ${student.studentPhone}, ${student.studentNationality},
      ${student.studentResidence}, ${student.studentRoom}, ${student.studentProgram},
      ${answersJson}::jsonb, ${submissionId}, true, ${addedById}
    )
    ON CONFLICT DO NOTHING
    RETURNING "id"
  `;

  return inserted.length > 0 ? "inserted" : "duplicate";
}

/** Retries transient DB connection errors with jitter for burst resilience. */
export async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i < maxRetries && isTransientDbError(error)) {
        await new Promise((r) => setTimeout(r, 200 * 2 ** i + Math.random() * 300));
        continue;
      }
      throw error;
    }
  }
}

function isTransientDbError(error: unknown): boolean {
  let cur: unknown = error;
  while (cur && typeof cur === "object") {
    const e = cur as { code?: unknown; message?: unknown; cause?: unknown };
    const code = typeof e.code === "string" ? e.code : "";
    if (
      ["53300", "57P01", "57P03", "08000", "08001", "08003", "08006", "ECONNRESET", "ETIMEDOUT", "ECONNREFUSED"].includes(
        code,
      )
    ) {
      return true;
    }
    if (
      typeof e.message === "string" &&
      /timeout exceeded when trying to connect|Connection terminated/i.test(e.message)
    ) {
      return true;
    }
    cur = e.cause;
  }
  return false;
}

/** Public form DTO: never exposes internal lat/lng coordinates, draft content, or unused student PII. */
export function toPublicFormDto(
  form: Form,
  opts?: {
    submissionCount?: number;
    mySubmission?: { id: string; answers: Record<string, AnswerValue>; submittedAt: string } | null;
    myUniversityId?: string | null;
    lockedAnswers?: Record<string, string>;
  },
) {
  const submissionCount = opts?.submissionCount ?? 0;
  const isFull = form.maxResponses !== null && submissionCount >= form.maxResponses;
  return {
    id: form.id,
    title: form.draft ? "" : form.title,
    description: form.draft ? "" : (form.description ?? ""),
    draft: form.draft,
    useLocation: form.useLocation,
    radius: radiusOf(form),
    opensAt: form.opensAt ? form.opensAt.toISOString() : null,
    closesAt: form.closesAt ? form.closesAt.toISOString() : null,
    schedule: scheduleState(form),
    maxResponses: form.maxResponses,
    submissionCount,
    isFull,
    allowEditResponse: form.useLocation ? false : form.allowEditResponse,
    mySubmission: opts?.mySubmission ?? null,
    myUniversityId: opts?.myUniversityId ?? null,
    lockedAnswers: opts?.lockedAnswers ?? {},
    fields: form.draft ? [] : fieldsOf(form),
  };
}

/** Staff/Admin form DTO: includes full configuration and submission count. */
export function toAdminFormDto(form: Form, submissionCount = 0) {
  return {
    id: form.id,
    title: form.title,
    description: form.description ?? "",
    draft: form.draft,
    publishedAt: form.publishedAt ? form.publishedAt.toISOString() : null,
    opensAt: form.opensAt ? form.opensAt.toISOString() : null,
    closesAt: form.closesAt ? form.closesAt.toISOString() : null,
    useLocation: form.useLocation,
    latitude: form.latitude,
    longitude: form.longitude,
    radius: radiusOf(form),
    onePerDevice: form.onePerDevice,
    maxResponses: form.maxResponses,
    autoAnnounce: form.autoAnnounce,
    announceCategory: form.announceCategory,
    allowEditResponse: form.useLocation ? false : form.allowEditResponse,
    fields: fieldsOf(form),
    submissionCount,
    createdAt: form.createdAt.toISOString(),
    updatedAt: form.updatedAt.toISOString(),
  };
}

export type SubmissionWithAddedBy = FormSubmission & {
  addedBy?: { name: string; email: string | null } | null;
};

export function toSubmissionDto(r: SubmissionWithAddedBy) {
  return {
    id: r.id,
    formId: r.formId,
    studentId: r.studentId,
    universityId: formatUniversityId(r.universityId) ?? r.universityId,
    rawUniversityId: r.universityId,
    studentName: r.studentName,
    studentArabicName: r.studentArabicName,
    studentPhone: r.studentPhone,
    studentNationality: r.studentNationality,
    studentResidence: r.studentResidence,
    studentRoom: r.studentRoom,
    studentProgram: r.studentProgram,
    answers: (r.answers ?? {}) as Record<string, AnswerValue>,
    latitude: r.latitude,
    longitude: r.longitude,
    accuracy: r.accuracy,
    isManual: r.isManual,
    addedBy: r.addedBy ? r.addedBy.email || r.addedBy.name : null,
    submittedAt: r.submittedAt.toISOString(),
  };
}

function buildExportColumns(form: Form) {
  const custom = fieldsOf(form);
  return [
    {
      header: "university_id",
      dir: "ltr" as const,
      align: "center" as const,
      value: (r: SubmissionWithAddedBy) => formatUniversityId(r.universityId) ?? r.universityId,
    },
    { header: "name_en", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.studentName },
    {
      header: "name_ar",
      dir: "rtl" as const,
      value: (r: SubmissionWithAddedBy) => r.studentArabicName ?? "",
    },
    { header: "phone", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.studentPhone ?? "" },
    { header: "nationality", value: (r: SubmissionWithAddedBy) => r.studentNationality ?? "" },
    { header: "residence", value: (r: SubmissionWithAddedBy) => r.studentResidence ?? "" },
    { header: "room_or_address", value: (r: SubmissionWithAddedBy) => r.studentRoom ?? "" },
    { header: "program", value: (r: SubmissionWithAddedBy) => r.studentProgram ?? "" },
    ...custom.map((f) => ({
      header: f.label,
      value: (r: SubmissionWithAddedBy) => {
        const val = (r.answers as Record<string, AnswerValue> | null)?.[f.id];
        return Array.isArray(val) ? val.join("; ") : val ?? "";
      },
    })),
    ...(form.useLocation
      ? [
          { header: "latitude", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.latitude ?? "" },
          { header: "longitude", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.longitude ?? "" },
          { header: "accuracy_m", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.accuracy ?? "" },
        ]
      : []),
    { header: "submitted_at", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => r.submittedAt.toISOString() },
    { header: "source", dir: "ltr" as const, value: (r: SubmissionWithAddedBy) => (r.isManual ? "manual" : "check-in") },
    {
      header: "added_by",
      value: (r: SubmissionWithAddedBy) => (r.isManual ? r.addedBy?.email || r.addedBy?.name || "staff" : ""),
    },
  ];
}

function safeExportSlug(title: string): string {
  return (
    title
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "form-responses"
  );
}

/** Builds a UTF-8 BOM CSV response with formula-injection neutralization. */
export function buildSubmissionsCsv(form: Form, rows: SubmissionWithAddedBy[]): Response {
  const columns = buildExportColumns(form);

  // Quote every cell and neutralize spreadsheet formulas (=, +, -, @, tab, CR).
  const cell = (v: unknown) =>
    '"' + String(v ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';

  const lines = [
    columns.map((c) => cell(c.header)).join(","),
    ...rows.map((r) => columns.map((c) => cell(c.value(r))).join(",")),
  ];

  const safeSlug = safeExportSlug(form.title);

  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Builds an Excel `.xlsx` response with bold headers, auto-width, RTL Arabic support, and formula neutralization. */
export async function buildSubmissionsXlsx(
  form: Form,
  rows: SubmissionWithAddedBy[],
  rtl = false,
): Promise<Response> {
  const columns = buildExportColumns(form);
  const bytes = await buildExcelBuffer<SubmissionWithAddedBy>({
    sheetName: form.title || "Responses",
    rtl,
    rows,
    columns: columns.map((c) => ({
      header: c.header,
      value: (r) => c.value(r),
      dir: "dir" in c ? c.dir : undefined,
      align: "align" in c ? c.align : undefined,
    })),
  });

  const safeSlug = safeExportSlug(form.title);

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeSlug}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
