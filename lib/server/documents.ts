import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, conflict, forbidden, notFound } from "@/lib/server/http";
import {
  extractDynamicFileIds,
  FINAL_EXIT_PLEDGE_TEXT_AR,
  getServiceMeta,
  normalizeSaudiIban,
  toCatalogServiceCode,
  validateServiceDynamicData,
} from "@/lib/documents/service-registry";
import {
  Prisma,
  type DocumentRequest,
  type DocumentRequestStatus,
  type DocumentType,
  type StudentDocument,
} from "@/prisma/generated/prisma/client";

// ─── Legacy request_type ↔ Unified DocumentType.code mapping ────────────────

const CATALOG_TO_LEGACY_CODE: Record<string, string> = {
  RESIDENCY: "iqomah_renewal",
  PASSPORT: "update_passport",
  EXIT_REENTRY_VISA: "exit_reentry_visa",
  RETURN_TICKET: "return_ticket",
  LETTER_OF_ENROLLMENT: "letter_of_enrollment",
  OTHER: "other",
};

const IBAN_VAULT_SERVICES = new Set([
  "TICKET_REIMBURSEMENT",
  "ARRIVAL_ALLOWANCE",
  "GRADUATION_ALLOWANCE",
  "STIPEND_DISBURSEMENT",
  "STUDENT_AID",
]);

export function toLegacyRequestTypeCode(code: string): string {
  return getServiceMeta(code)?.legacyCode ?? CATALOG_TO_LEGACY_CODE[code] ?? code.toLowerCase();
}

export function slugifyCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

/** Resolves a DocumentType by ID, exact catalog code, or legacy request_type alias. */
export async function resolveDocumentType(ref: string): Promise<DocumentType> {
  const trimmed = ref.trim();
  const mappedCode = toCatalogServiceCode(trimmed);
  const found = await prisma.documentType.findFirst({
    where: {
      OR: [{ id: trimmed }, { code: mappedCode }, { code: trimmed }],
    },
  });
  if (!found) throw badRequest(`Unknown document type: ${trimmed}`);
  return found;
}

// ─── File ownership check (prevents IDOR attachment hijacking) ──────────────

export async function assertFilesOwnedBy(
  fileIds: string[],
  userId: string,
  allowStaff: boolean,
) {
  if (!fileIds.length) return;
  const unique = [...new Set(fileIds)];
  // Filter ownership in the query and return a uniform 400 to prevent file-ID existence probing.
  const files = await prisma.fileRecord.findMany({
    where: { id: { in: unique } },
    select: { id: true, uploadedById: true },
  });
  if (files.length !== unique.length) {
    throw badRequest("One or more referenced files are invalid or unavailable");
  }
  if (allowStaff) return;

  const notUploadedByStudent = files
    .filter((f) => f.uploadedById !== userId)
    .map((f) => f.id);

  if (notUploadedByStudent.length === 0) return;

  const linkedVaultDocs = await prisma.studentDocument.findMany({
    where: {
      studentId: userId,
      OR: [
        { fileId: { in: notUploadedByStudent } },
        { fileUrl: { in: notUploadedByStudent } },
      ],
    },
    select: { fileId: true, fileUrl: true },
  });

  const ownedViaVault = new Set<string>();
  for (const doc of linkedVaultDocs) {
    if (doc.fileId) ownedViaVault.add(doc.fileId);
    if (doc.fileUrl) ownedViaVault.add(doc.fileUrl);
  }

  if (notUploadedByStudent.some((id) => !ownedViaVault.has(id))) {
    throw badRequest("One or more referenced files are invalid or unavailable");
  }
}

// ─── Zod schemas ────────────────────────────────────────────────────────────

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "must be YYYY-MM-DD")
  .transform((s) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`))
  .nullish();

const serviceCategorySchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(z.enum(["TRAVEL", "FINANCIAL", "IMMIGRATION", "ACADEMIC", "GENERAL"]));

const documentTypeBaseFields = {
  nameEn: z.string().trim().min(1, "required").max(120),
  nameAr: z.string().trim().max(120).nullish(),
  descriptionEn: z.string().trim().max(500).nullish(),
  descriptionAr: z.string().trim().max(500).nullish(),
  category: serviceCategorySchema,
  sortOrder: z.number().int().min(0).max(10_000),
  active: z.boolean(),
  canSelfUpload: z.boolean(),
  canRequest: z.boolean(),
  isOpen: z.boolean(),
  allowMultiple: z.boolean(),
  savesToVault: z.boolean(),
  hideWhenExpired: z.boolean(),
  iqomahOnly: z.boolean(),
  requiresAttachment: z.boolean(),
  requiresResultFile: z.boolean(),
  hasNumber: z.boolean(),
  hasIssueDate: z.boolean(),
  hasExpiryDate: z.boolean(),
  hasIssuedBy: z.boolean(),
};

export const createDocumentTypeSchema = z.object({
  ...documentTypeBaseFields,
  code: z.string().trim().max(64).optional(),
  category: serviceCategorySchema.default("GENERAL"),
  sortOrder: z.number().int().min(0).max(10_000).default(100),
  active: z.boolean().default(true),
  canSelfUpload: z.boolean().default(true),
  canRequest: z.boolean().default(false),
  isOpen: z.boolean().default(true),
  allowMultiple: z.boolean().default(true),
  savesToVault: z.boolean().default(true),
  hideWhenExpired: z.boolean().default(false),
  iqomahOnly: z.boolean().default(false),
  requiresAttachment: z.boolean().default(false),
  requiresResultFile: z.boolean().default(false),
  hasNumber: z.boolean().default(false),
  hasIssueDate: z.boolean().default(false),
  hasExpiryDate: z.boolean().default(true),
  hasIssuedBy: z.boolean().default(false),
});

// Important: no .default() here, otherwise Zod fills omitted fields on PATCH and overwrites DB flags.
export const updateDocumentTypeSchema = z.object(documentTypeBaseFields).partial();

export const createStudentDocSchema = z
  .object({
    documentTypeId: z.string().trim().min(1).nullish(),
    customName: z.string().trim().min(1).max(120).nullish(),
    number: z.string().trim().max(120).nullish(),
    issuedAt: optDate,
    expiresAt: optDate,
    issuedBy: z.string().trim().max(200).nullish(),
    fileId: z.string().trim().min(1).max(128).nullish(),
  })
  .refine((v) => !!(v.documentTypeId || v.customName), {
    message: "Either documentTypeId or customName is required",
    path: ["customName"],
  });

export const updateStudentDocSchema = z.object({
  customName: z.string().trim().min(1).max(120).optional(),
  number: z.string().trim().max(120).nullish(),
  issuedAt: optDate,
  expiresAt: optDate,
  issuedBy: z.string().trim().max(200).nullish(),
  fileId: z.string().trim().min(1).max(128).nullish(),
});

export const boundedDynamicDataSchema = z
  .record(z.string().max(64), z.unknown())
  .refine((v) => Object.keys(v).length <= 30, "dynamic_data: too many keys")
  .refine((v) => {
    try {
      return JSON.stringify(v).length <= 16_384;
    } catch {
      return false;
    }
  }, "dynamic_data: payload exceeds 16 KB limit");

export const createDocumentRequestSchema = z.object({
  request_type: z.string().trim().min(1).max(120).optional(),
  documentTypeId: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().max(2000).nullish(),
  attachment_file_ids: z.array(z.string().trim().min(1).max(128)).max(10).default([]),
  dynamic_data: boundedDynamicDataSchema.nullish(),
});

const STATUS_MAP: Record<string, DocumentRequestStatus> = {
  pending: "PENDING",
  approved: "APPROVED",
  in_progress: "IN_PROGRESS",
  completed: "COMPLETED",
  rejected: "REJECTED",
  cancelled: "CANCELLED",
};

export function parseStatus(raw: string): DocumentRequestStatus {
  const s = STATUS_MAP[raw.trim().toLowerCase()];
  if (!s) throw badRequest(`Invalid status: ${raw}`);
  return s;
}

// ─── Domain validation & helpers for requests ───────────────────────────────

export function prepareRequestDynamicData(
  docCode: string,
  rawDynamicData: unknown,
): Record<string, unknown> {
  const validated = validateServiceDynamicData(docCode, rawDynamicData);
  if (toCatalogServiceCode(docCode) === "FINAL_EXIT_VISA") {
    return {
      ...validated,
      pledge_accepted_at: new Date().toISOString(),
      pledge_text_ar: FINAL_EXIT_PLEDGE_TEXT_AR,
    };
  }
  return validated;
}

export async function validateIqomahConstraint(
  studentId: string,
  docType: DocumentType,
  dynamicData: Record<string, unknown> | null | undefined,
) {
  const serviceMeta = getServiceMeta(docType.code);
  const eligibility = serviceMeta?.eligibility ?? (docType.iqomahOnly ? "IQOMAH_ONLY" : "ALL");
  const isIqomahOnly = eligibility === "IQOMAH_ONLY" || docType.iqomahOnly;
  const isVisitorOnly = eligibility === "VISITOR_ONLY";

  if (!isIqomahOnly && !isVisitorOnly) return;

  const residency = await prisma.studentDocument.findFirst({
    where: {
      studentId,
      isCurrent: true,
      documentType: { code: "RESIDENCY" },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (isIqomahOnly) {
    if (!residency?.number || !residency.number.startsWith("2")) {
      throw forbidden("This request is only available to Iqomah holders");
    }
  } else if (isVisitorOnly) {
    if (!residency?.number || residency.number.startsWith("2")) {
      throw forbidden("This request is only available to Visitor ID holders");
    }
  }

  if (
    toCatalogServiceCode(docType.code) === "EXIT_REENTRY_VISA" &&
    residency?.expiresAt &&
    dynamicData
  ) {
    const candidateDates: Date[] = [];
    for (const key of ["return_to_ksa_before", "return_date", "date_of_expiry"] as const) {
      const parsed = parseOptIsoDate(dynamicData[key]);
      if (parsed) candidateDates.push(parsed);
    }
    if (dynamicData.duration_days != null) {
      const days = Number(dynamicData.duration_days);
      if (Number.isFinite(days) && days > 0) {
        candidateDates.push(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
      }
    }
    if (candidateDates.some((d) => d.getTime() > residency.expiresAt!.getTime())) {
      throw badRequest("Requested return date exceeds your Iqomah expiry date");
    }
  }
}

export async function validateNewRequest(
  studentId: string,
  docType: DocumentType,
  dynamicData: Record<string, unknown> | null | undefined,
  attachmentFileIds: string[],
) {
  if (!docType.active || !docType.canRequest) {
    throw badRequest("This document type cannot be requested");
  }
  if (!docType.isOpen) {
    throw badRequest("Requests for this document type are currently closed");
  }

  const dynamicFileIds = extractDynamicFileIds(dynamicData);
  if (
    docType.requiresAttachment &&
    attachmentFileIds.length === 0 &&
    dynamicFileIds.length === 0
  ) {
    throw badRequest("An attachment is required for this request");
  }

  // Anti-spam: block duplicate active request of the same type
  const activeDuplicate = await prisma.documentRequest.findFirst({
    where: {
      studentId,
      documentTypeId: docType.id,
      status: { in: ["PENDING", "APPROVED", "IN_PROGRESS"] },
    },
    select: { id: true },
  });
  if (activeDuplicate) {
    throw conflict("You already have an active request of this type");
  }

  await validateIqomahConstraint(studentId, docType, dynamicData);
}

export interface StudentRequestSnapshot {
  nameEn: string | null;
  nameAr: string | null;
  universityId: string | null;
  residencyNumber: string | null;
  residencyType: "IQOMAH" | "VISITOR" | "NONE";
  residencyExpiresAt: string | null;
  nationality: string | null;
  phone: string | null;
  programName: string | null;
  programNameAr: string | null;
  passportFileId: string | null;
  residencyFileId: string | null;
  capturedAt: string;
}

/**
 * Enforces identity vault prerequisites (`PASSPORT` + `RESIDENCY` scans) when required by the service
 * and captures a point-in-time student snapshot for auditability and export.
 */
export async function buildStudentSnapshotAndVerifyVault(
  studentId: string,
  docCode: string,
): Promise<StudentRequestSnapshot> {
  const [student, vaultDocs] = await Promise.all([
    prisma.student.findUnique({
      where: { userId: studentId },
      select: {
        arabicName: true,
        nationality: true,
        phone: true,
        user: { select: { name: true, universityId: true } },
        program: { select: { nameEn: true, nameAr: true } },
      },
    }),
    prisma.studentDocument.findMany({
      where: {
        studentId,
        isCurrent: true,
        documentType: { code: { in: ["PASSPORT", "RESIDENCY"] } },
      },
      include: {
        documentType: { select: { code: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const passportDoc = vaultDocs.find((d) => d.documentType?.code === "PASSPORT") ?? null;
  const residencyDoc = vaultDocs.find((d) => d.documentType?.code === "RESIDENCY") ?? null;

  const passportFileId = passportDoc?.fileId ?? passportDoc?.fileUrl ?? null;
  const residencyFileId = residencyDoc?.fileId ?? residencyDoc?.fileUrl ?? null;

  const serviceMeta = getServiceMeta(docCode);
  if (serviceMeta?.requiresIdentityVaultDocs && (!passportFileId || !residencyFileId)) {
    throw badRequest("Passport and Residency scans must be uploaded to your Vault first");
  }

  const residencyNumber = residencyDoc?.number ?? null;
  const residencyType: "IQOMAH" | "VISITOR" | "NONE" = residencyNumber?.startsWith("2")
    ? "IQOMAH"
    : residencyNumber
      ? "VISITOR"
      : "NONE";

  return {
    nameEn: student?.user.name ?? null,
    nameAr: student?.arabicName ?? null,
    universityId: student?.user.universityId ?? null,
    residencyNumber,
    residencyType,
    residencyExpiresAt: residencyDoc?.expiresAt
      ? residencyDoc.expiresAt.toISOString().slice(0, 10)
      : null,
    nationality: student?.nationality ?? null,
    phone: student?.phone ?? null,
    programName: student?.program?.nameEn ?? null,
    programNameAr: student?.program?.nameAr ?? null,
    passportFileId,
    residencyFileId,
    capturedAt: new Date().toISOString(),
  };
}

/**
 * Best-effort upsert of the student's `BANK_IBAN_LETTER` Vault document when requested.
 * Silently ignores `P2002` unique collisions so one student cannot probe another's IBAN.
 */
export async function maybeSaveIbanToVault(
  studentId: string,
  docCode: string,
  dynamicData: Record<string, unknown> | null | undefined,
) {
  if (!dynamicData) return;
  if (!IBAN_VAULT_SERVICES.has(toCatalogServiceCode(docCode))) return;
  if (dynamicData.save_iban_to_vault !== true) return;
  if (typeof dynamicData.iban_file_id !== "string" || !dynamicData.iban_file_id.trim()) return;

  const ibanFileId = dynamicData.iban_file_id.trim();
  const bankDocType = await prisma.documentType.findUnique({
    where: { code: "BANK_IBAN_LETTER" },
    select: { id: true },
  });
  if (!bankDocType) return;

  const normalizedIban =
    typeof dynamicData.iban === "string" && dynamicData.iban.trim()
      ? normalizeSaudiIban(dynamicData.iban)
      : null;

  try {
    const existing = await prisma.studentDocument.findFirst({
      where: {
        studentId,
        documentTypeId: bankDocType.id,
        isCurrent: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    if (existing) {
      await prisma.studentDocument.update({
        where: { id: existing.id },
        data: {
          source: "SELF_UPLOAD",
          isCurrent: true,
          fileId: ibanFileId,
          fileUrl: ibanFileId,
          number: normalizedIban,
        },
      });
    } else {
      await prisma.studentDocument.create({
        data: {
          studentId,
          documentTypeId: bankDocType.id,
          source: "SELF_UPLOAD",
          isCurrent: true,
          fileId: ibanFileId,
          fileUrl: ibanFileId,
          number: normalizedIban,
        },
      });
    }
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return;
    }
    throw err;
  }
}

// ─── Fulfillment: Auto-deliver completed request into Student Vault ─────────

export function parseOptIsoDate(val: unknown): Date | null {
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  if (typeof val !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(val)) return null;
  const d = new Date(`${val.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function deliverRequestToVault(
  tx: Prisma.TransactionClient,
  req: DocumentRequest & { documentType: DocumentType },
  resultFileId: string | null,
  newExpiryDate?: Date | string | null,
) {
  const dt = req.documentType;
  if (!dt.savesToVault) return;

  const parsedNewExpiry = parseOptIsoDate(newExpiryDate);

  const dyn =
    req.dynamicData && typeof req.dynamicData === "object" && !Array.isArray(req.dynamicData)
      ? (req.dynamicData as Record<string, unknown>)
      : {};

  // Residency / Visitor ID Renewal: update (or create) the current RESIDENCY doc in place, preserving number
  if (dt.code === "RESIDENCY" || dt.code === "VISITOR_ID_RENEWAL") {
    if (!parsedNewExpiry && !resultFileId) return;

    const residencyType =
      dt.code === "RESIDENCY"
        ? dt
        : await tx.documentType.findUnique({ where: { code: "RESIDENCY" } });
    if (!residencyType) return;

    const alreadyDelivered = await tx.studentDocument.findUnique({
      where: { sourceRequestId: req.id },
    });
    if (alreadyDelivered) {
      await tx.studentDocument.update({
        where: { id: alreadyDelivered.id },
        data: {
          ...(parsedNewExpiry ? { expiresAt: parsedNewExpiry } : {}),
          ...(resultFileId ? { fileId: resultFileId, fileUrl: resultFileId } : {}),
        },
      });
      return;
    }

    const existingResidency = await tx.studentDocument.findFirst({
      where: { studentId: req.studentId, documentTypeId: residencyType.id, isCurrent: true },
      orderBy: { updatedAt: "desc" },
    });

    if (existingResidency) {
      await tx.studentDocument.update({
        where: { id: existingResidency.id },
        data: {
          ...(parsedNewExpiry ? { expiresAt: parsedNewExpiry } : {}),
          ...(resultFileId ? { fileId: resultFileId, fileUrl: resultFileId } : {}),
          source: "REQUEST_FULFILLED",
          sourceRequestId: req.id,
        },
      });
    } else {
      await tx.studentDocument.create({
        data: {
          studentId: req.studentId,
          documentTypeId: residencyType.id,
          source: "REQUEST_FULFILLED",
          sourceRequestId: req.id,
          isCurrent: true,
          fileId: resultFileId,
          fileUrl: resultFileId,
          issuedAt: new Date(),
          expiresAt: parsedNewExpiry,
        },
      });
    }
    return;
  }

  // Special case: Passport Update syncs new passport fields into the student's active PASSPORT doc
  if (dt.code === "PASSPORT") {
    const existing = await tx.studentDocument.findFirst({
      where: { studentId: req.studentId, documentTypeId: dt.id, isCurrent: true },
    });
    const newNumber =
      typeof dyn.new_passport_number === "string" && dyn.new_passport_number.trim()
        ? dyn.new_passport_number.trim().slice(0, 64)
        : undefined;
    const issuedAt = parseOptIsoDate(dyn.date_of_issue) ?? undefined;
    const expiresAt = parsedNewExpiry ?? parseOptIsoDate(dyn.date_of_expiry) ?? undefined;
    const issuedBy =
      typeof dyn.issuing_office === "string" && dyn.issuing_office.trim()
        ? dyn.issuing_office.trim().slice(0, 120)
        : undefined;
    const dynPassportFile =
      (typeof dyn.passport_file_id === "string" && dyn.passport_file_id.trim()) ||
      (typeof dyn.passport_file === "string" && dyn.passport_file.trim()) ||
      undefined;
    const fileRef = resultFileId ?? dynPassportFile;

    if (existing) {
      await tx.studentDocument.update({
        where: { id: existing.id },
        data: {
          ...(newNumber ? { number: newNumber } : {}),
          ...(issuedAt ? { issuedAt } : {}),
          ...(expiresAt ? { expiresAt } : {}),
          ...(issuedBy ? { issuedBy } : {}),
          ...(fileRef ? { fileId: fileRef, fileUrl: fileRef } : {}),
          source: "REQUEST_FULFILLED",
          sourceRequestId: req.id,
        },
      });
    } else {
      await tx.studentDocument.create({
        data: {
          studentId: req.studentId,
          documentTypeId: dt.id,
          source: "REQUEST_FULFILLED",
          sourceRequestId: req.id,
          number: newNumber ?? null,
          issuedAt: issuedAt ?? null,
          expiresAt: expiresAt ?? null,
          issuedBy: issuedBy ?? null,
          fileId: fileRef ?? null,
          fileUrl: fileRef ?? null,
        },
      });
    }
    return;
  }

  // Only deliver to vault if there is a result file or expiry metadata
  const inferredExpiry =
    parsedNewExpiry ??
    parseOptIsoDate(dyn.return_to_ksa_before) ??
    parseOptIsoDate(dyn.return_date) ??
    parseOptIsoDate(dyn.date_of_expiry) ??
    null;

  if (!resultFileId && !inferredExpiry) return;

  // Idempotency: if already delivered for this request, update in place
  const alreadyDelivered = await tx.studentDocument.findUnique({
    where: { sourceRequestId: req.id },
  });
  if (alreadyDelivered) {
    await tx.studentDocument.update({
      where: { id: alreadyDelivered.id },
      data: {
        ...(resultFileId ? { fileId: resultFileId, fileUrl: resultFileId } : {}),
        ...(inferredExpiry ? { expiresAt: inferredExpiry } : {}),
      },
    });
    return;
  }

  // For singleton types (allowMultiple = false), archive previous active record
  if (!dt.allowMultiple) {
    await tx.studentDocument.updateMany({
      where: { studentId: req.studentId, documentTypeId: dt.id, isCurrent: true },
      data: { isCurrent: false },
    });
  }

  await tx.studentDocument.create({
    data: {
      studentId: req.studentId,
      documentTypeId: dt.id,
      source: "REQUEST_FULFILLED",
      sourceRequestId: req.id,
      isCurrent: true,
      fileId: resultFileId,
      fileUrl: resultFileId,
      issuedAt: new Date(),
      expiresAt: inferredExpiry,
    },
  });
}

// ─── DTO Serializers ────────────────────────────────────────────────────────

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

export function toStudentVaultDocDto(
  d: StudentDocument & {
    documentType: Pick<
      DocumentType,
      "id" | "code" | "nameEn" | "nameAr" | "hideWhenExpired"
    > | null;
  },
) {
  return {
    id: d.id,
    type: d.documentType?.code ?? null,
    documentTypeId: d.documentTypeId,
    documentType: d.documentType,
    nameEn: d.documentType?.nameEn ?? d.customName,
    nameAr: d.documentType?.nameAr ?? d.customName,
    customName: d.customName,
    source: d.source,
    fileId: d.fileId ?? d.fileUrl,
    fileUrl: d.fileUrl ?? d.fileId,
    number: d.number,
    issuedAt: day(d.issuedAt),
    expiresAt: day(d.expiresAt),
    issuedBy: d.issuedBy,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

export const documentRequestInclude = {
  documentType: true,
  handledBy: {
    select: { id: true, name: true },
  },
  student: {
    select: {
      userId: true,
      arabicName: true,
      nationality: true,
      phone: true,
      user: { select: { name: true, universityId: true } },
      program: { select: { id: true, nameEn: true, nameAr: true } },
      documents: {
        where: { isCurrent: true, documentType: { code: "RESIDENCY" } },
        select: { number: true, expiresAt: true, fileId: true, fileUrl: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
    },
  },
} satisfies Prisma.DocumentRequestInclude;

export type DocumentRequestWithRelations = Prisma.DocumentRequestGetPayload<{
  include: typeof documentRequestInclude;
}>;

export function toDocumentRequestDto(r: DocumentRequestWithRelations) {
  const liveResidency = r.student.documents?.[0] ?? null;
  const fallbackSnapshot: StudentRequestSnapshot | null = r.studentSnapshot
    ? null
    : {
        nameEn: r.student.user.name ?? null,
        nameAr: r.student.arabicName ?? null,
        universityId: r.student.user.universityId ?? null,
        residencyNumber: liveResidency?.number ?? null,
        residencyType: liveResidency?.number?.trim().startsWith("2")
          ? "IQOMAH"
          : liveResidency?.number?.trim()
            ? "VISITOR"
            : "NONE",
        residencyExpiresAt: day(liveResidency?.expiresAt),
        nationality: r.student.nationality ?? null,
        phone: r.student.phone ?? null,
        programName: r.student.program?.nameEn ?? null,
        programNameAr: r.student.program?.nameAr ?? null,
        passportFileId: null,
        residencyFileId: liveResidency?.fileId ?? liveResidency?.fileUrl ?? null,
        capturedAt: r.createdAt.toISOString(),
      };

  return {
    id: r.id,
    user_id: r.studentId,
    studentId: r.studentId,
    user_name: r.student.user.name || r.student.arabicName || "Student",
    request_type: toLegacyRequestTypeCode(r.documentType.code),
    documentTypeId: r.documentTypeId,
    documentType: r.documentType,
    notes: r.notes ?? "",
    attachment_file_ids: r.attachmentFileIds,
    dynamic_data: r.dynamicData ?? null,
    studentSnapshot: r.studentSnapshot ?? fallbackSnapshot,
    result_file_id: r.resultFileId ?? null,
    status: r.status.toLowerCase(),
    statusCode: r.status,
    admin_note: r.adminNote ?? "",
    created_at: r.createdAt.toISOString(),
    updated_at: r.updatedAt.toISOString(),
  };
}

export async function requireOwnStudentDoc(id: string, userId: string, isStaff: boolean) {
  const doc = await prisma.studentDocument.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          user: { select: { role: true } },
        },
      },
      documentType: {
        select: {
          id: true,
          code: true,
          nameEn: true,
          nameAr: true,
          hideWhenExpired: true,
          canSelfUpload: true,
        },
      },
    },
  });
  if (!doc) throw notFound("Document not found");
  if (!isStaff && doc.studentId !== userId) throw forbidden();
  if (isStaff && doc.studentId !== userId && doc.student.user.role !== "STUDENT") {
    throw notFound("Document not found");
  }
  return doc;
}
