import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, conflict, forbidden, notFound } from "@/lib/server/http";
import type {
  DocumentRequest,
  DocumentRequestStatus,
  DocumentType,
  Prisma,
  StudentDocument,
} from "@/prisma/generated/prisma/client";

// ─── Legacy request_type ↔ Unified DocumentType.code mapping ────────────────

const LEGACY_TO_CATALOG_CODE: Record<string, string> = {
  iqomah_renewal: "RESIDENCY",
  update_passport: "PASSPORT",
  exit_reentry_visa: "EXIT_REENTRY_VISA",
  return_ticket: "RETURN_TICKET",
  letter_of_enrollment: "LETTER_OF_ENROLLMENT",
  other: "OTHER",
};

const CATALOG_TO_LEGACY_CODE: Record<string, string> = {
  RESIDENCY: "iqomah_renewal",
  PASSPORT: "update_passport",
  EXIT_REENTRY_VISA: "exit_reentry_visa",
  RETURN_TICKET: "return_ticket",
  LETTER_OF_ENROLLMENT: "letter_of_enrollment",
  OTHER: "other",
};

export function toLegacyRequestTypeCode(code: string): string {
  return CATALOG_TO_LEGACY_CODE[code] ?? code.toLowerCase();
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
  const mappedCode = LEGACY_TO_CATALOG_CODE[trimmed.toLowerCase()] ?? trimmed.toUpperCase();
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
    where: {
      id: { in: unique },
      ...(allowStaff ? {} : { uploadedById: userId }),
    },
    select: { id: true },
  });
  if (files.length !== unique.length) {
    throw badRequest("One or more referenced files are invalid or unavailable");
  }
}

// ─── Zod schemas ────────────────────────────────────────────────────────────

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "must be YYYY-MM-DD")
  .transform((s) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`))
  .nullish();

const documentTypeBaseFields = {
  nameEn: z.string().trim().min(1, "required").max(120),
  nameAr: z.string().trim().max(120).nullish(),
  descriptionEn: z.string().trim().max(500).nullish(),
  descriptionAr: z.string().trim().max(500).nullish(),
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

// ─── Domain validation for requests ─────────────────────────────────────────

export async function validateIqomahConstraint(
  studentId: string,
  docType: DocumentType,
  dynamicData: Record<string, unknown> | null | undefined,
) {
  if (!docType.iqomahOnly) return;
  const residency = await prisma.studentDocument.findFirst({
    where: {
      studentId,
      isCurrent: true,
      documentType: { code: "RESIDENCY" },
    },
  });
  if (!residency?.number || !residency.number.startsWith("2")) {
    throw forbidden("This request is only available to Iqomah holders");
  }
  if (docType.code === "EXIT_REENTRY_VISA" && residency.expiresAt && dynamicData) {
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
  if (docType.requiresAttachment && attachmentFileIds.length === 0) {
    // update_passport may pass its scan inside dynamic_data.passport_file
    const dynFile =
      typeof dynamicData?.passport_file === "string" && dynamicData.passport_file.trim();
    if (!dynFile) {
      throw badRequest("An attachment is required for this request");
    }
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

// ─── Fulfillment: Auto-deliver completed request into Student Vault ─────────

function parseOptIsoDate(val: unknown): Date | null {
  if (typeof val !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(val)) return null;
  const d = new Date(`${val.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function deliverRequestToVault(
  tx: Prisma.TransactionClient,
  req: DocumentRequest & { documentType: DocumentType },
  resultFileId: string | null,
) {
  const dt = req.documentType;
  if (!dt.savesToVault) return;

  const dyn =
    req.dynamicData && typeof req.dynamicData === "object" && !Array.isArray(req.dynamicData)
      ? (req.dynamicData as Record<string, unknown>)
      : {};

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
    const expiresAt = parseOptIsoDate(dyn.date_of_expiry) ?? undefined;
    const issuedBy =
      typeof dyn.issuing_office === "string" && dyn.issuing_office.trim()
        ? dyn.issuing_office.trim().slice(0, 120)
        : undefined;
    const fileRef =
      resultFileId ??
      (typeof dyn.passport_file === "string" && dyn.passport_file.trim()
        ? dyn.passport_file.trim()
        : undefined);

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

  // Only deliver to vault if there is a result file or expiry metadata (e.g. Iqomah Renewal may have no file)
  const inferredExpiry =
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
  student: {
    select: {
      userId: true,
      arabicName: true,
      user: { select: { name: true, universityId: true } },
    },
  },
} satisfies Prisma.DocumentRequestInclude;

export type DocumentRequestWithRelations = Prisma.DocumentRequestGetPayload<{
  include: typeof documentRequestInclude;
}>;

export function toDocumentRequestDto(r: DocumentRequestWithRelations) {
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
