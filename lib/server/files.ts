import prisma from "@/lib/prisma";
import type { Session } from "@/lib/auth";
import { forbidden, notFound } from "@/lib/server/http";
import { getStorage } from "@/lib/server/storage";
import type { FileRecord } from "@/prisma/generated/prisma/client";
import { hasAnyScope, hasAnyStaffAccess, isAdminRole } from "@/lib/rbac-shared";

export const MAX_FILE_BYTES = Math.floor(4.5 * 1024 * 1024); // 4.5 MB Netlify-safe cap
export const MAX_PDF_FILE_BYTES = MAX_FILE_BYTES; // 4.5 MB Netlify-safe PDF cap
export const MAX_SCHEDULE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB for schedule PDFs
export const MAX_UPLOAD_BODY_BYTES = MAX_FILE_BYTES + 256 * 1024; // 4.5 MB + multipart overhead
export const MAX_STUDENT_FILES = 100;
export const MAX_STUDENT_STORAGE_BYTES = 150 * 1024 * 1024; // 150 MB per student

const ALLOWED_KINDS = new Set([
  "passport",
  "iqomah",
  "iban_letter",
  "document",
  "general",
  "request_attachment",
  "request_result",
  "result-letter",
  "letterhead",
  "logo",
  "announcement",
  "announcements",
  "complaint",
  "permission_ticket",
  "form",
  "schedule",
]);

export function sanitizeKind(raw: string | null | undefined): string {
  const k = (raw || "general").trim().toLowerCase();
  return ALLOWED_KINDS.has(k) ? k : "general";
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "file";
  const cleaned = base.replace(/[\r\n"<>|:*?]/g, "_").trim();
  return cleaned.slice(0, 180) || "file";
}

/**
 * Verifies actual file magic bytes (never trusts client-supplied MIME header alone).
 * Returns the verified canonical MIME type, or null if unsupported.
 */
export function detectAllowedMime(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // PDF: %PDF- (5 bytes)
  if (
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return "application/pdf";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: GIF87a or GIF89a (6 bytes)
  if (buf.length >= 6) {
    const sig = buf.subarray(0, 6).toString("ascii");
    if (sig === "GIF87a" || sig === "GIF89a") {
      return "image/gif";
    }
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Loads a FileRecord and enforces strict scope-aware IDOR access control:
 * - ADMIN can access all files.
 * - Any user can access files they uploaded, public letterhead/logo assets, or announcement attachments.
 * - Students can access files linked to their own StudentDocument, DocumentRequest, Complaint,
 *   non-internal ComplaintMessage, Permission, StudentSchedule, or FormSubmission.
 * - Staff / Hybrid Students can ONLY access another user's file if it is linked to a module
 *   covered by their granted `staffScopes`. Orphan/unlinked files are denied (403) for non-owners.
 */
export async function requireAccessibleFile(id: string, session: Session): Promise<FileRecord> {
  const file = await prisma.fileRecord.findUnique({ where: { id } });
  if (!file) throw notFound("File not found");

  if (isAdminRole(session.user)) {
    return file;
  }
  if (file.uploadedById === session.user.id) {
    return file;
  }
  if (file.kind === "letterhead" || file.kind === "logo") {
    return file;
  }

  const announcementFile = await prisma.announcement.findFirst({
    where: { attachmentFileIds: { has: file.id } },
    select: { id: true },
  });
  if (announcementFile) {
    return file;
  }

  const canReadDocFiles = hasAnyScope(session.user, [
    "documents:read",
    "documents:process",
    "documents:export",
    "students:read_sensitive",
  ]);
  const canReadComplaintFiles = hasAnyScope(session.user, [
    "complaints:read",
    "complaints:manage",
  ]);
  const canReadPermissionFiles = hasAnyScope(session.user, [
    "permissions:read",
    "permissions:approve",
  ]);
  const canReadFormFiles = hasAnyScope(session.user, ["forms:read", "forms:manage"]);
  const canReadTransportFiles = hasAnyScope(session.user, [
    "transport:read",
    "transport:manage",
  ]);

  const [
    docMatch,
    requestMatch,
    dynamicReqMatch,
    complaintMatch,
    complaintMsgMatch,
    permMatch,
    scheduleMatch,
    formMatch,
  ] = await Promise.all([
    prisma.studentDocument.findFirst({
      where: {
        ...(canReadDocFiles ? {} : { studentId: session.user.id }),
        OR: [{ fileId: file.id }, { fileUrl: file.id }],
      },
      select: { id: true },
    }),
    prisma.documentRequest.findFirst({
      where: {
        ...(canReadDocFiles ? {} : { studentId: session.user.id }),
        OR: [{ resultFileId: file.id }, { attachmentFileIds: { has: file.id } }],
      },
      select: { id: true },
    }),
    canReadDocFiles
      ? prisma.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "document_request"
          WHERE "dynamicData"::text LIKE ${`%${file.id}%`}
          LIMIT 1
        `
      : prisma.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "document_request"
          WHERE "studentId" = ${session.user.id}
            AND "dynamicData"::text LIKE ${`%${file.id}%`}
          LIMIT 1
        `,
    prisma.complaint.findFirst({
      where: {
        ...(canReadComplaintFiles ? {} : { studentId: session.user.id }),
        attachments: { has: file.id },
      },
      select: { id: true },
    }),
    prisma.complaintMessage.findFirst({
      where: {
        attachments: { has: file.id },
        ...(canReadComplaintFiles
          ? {
              OR: [
                { isInternalNote: false },
                { complaint: { studentId: { not: session.user.id } } },
              ],
            }
          : {
              isInternalNote: false,
              complaint: { studentId: session.user.id },
            }),
      },
      select: { id: true },
    }),
    prisma.permission.findFirst({
      where: {
        ...(canReadPermissionFiles ? {} : { studentId: session.user.id }),
        ticketAttachmentId: file.id,
      },
      select: { id: true },
    }),
    prisma.studentSchedule.findFirst({
      where: {
        ...(canReadTransportFiles ? {} : { studentId: session.user.id }),
        sourceFileId: file.id,
      },
      select: { id: true },
    }),
    canReadFormFiles
      ? prisma.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "form_submission"
          WHERE "answers"::text LIKE ${`%${file.id}%`}
          LIMIT 1
        `
      : prisma.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "form_submission"
          WHERE "studentId" = ${session.user.id}
            AND "answers"::text LIKE ${`%${file.id}%`}
          LIMIT 1
        `,
  ]);

  if (
    !docMatch &&
    !requestMatch &&
    dynamicReqMatch.length === 0 &&
    !complaintMatch &&
    !complaintMsgMatch &&
    !permMatch &&
    !scheduleMatch &&
    formMatch.length === 0
  ) {
    if (hasAnyStaffAccess(session.user)) {
      throw forbidden("Forbidden");
    }
    // Return uniform 404 to avoid leaking whether an arbitrary FileRecord ID exists to students.
    throw notFound("File not found");
  }
  return file;
}

/** Best-effort removal of storage blobs (local disk or Google Drive) to prevent orphaned files. */
export async function deleteStorageObjects(
  files: Array<{ provider: string; storageKey: string }>,
) {
  if (!files.length) return;
  await Promise.allSettled(
    files.map((f) => getStorage(f.provider).remove(f.storageKey)),
  );
}

/**
 * Deletes personal FileRecord rows and backing storage blobs uploaded by a deleted student,
 * skipping system/public assets (letterheads, logos, announcements) so shared files are never lost.
 */
export async function cleanupUserFilesBeforeDelete(userId: string) {
  const files = await prisma.fileRecord.findMany({
    where: {
      uploadedById: userId,
      kind: { notIn: ["letterhead", "logo", "announcement", "announcements"] },
    },
    select: { id: true, provider: true, storageKey: true },
  });
  if (!files.length) return;
  await prisma.fileRecord.deleteMany({
    where: { id: { in: files.map((f) => f.id) } },
  });
  await deleteStorageObjects(files);
}

/** Removes a FileRecord + its backing blob if it is no longer referenced by any doc or request. */
export async function removeFileIfUnreferenced(fileId: string | null | undefined) {
  if (!fileId) return;
  const file = await prisma.fileRecord.findUnique({
    where: { id: fileId },
    select: { id: true, provider: true, storageKey: true, kind: true },
  });
  if (!file || file.kind === "letterhead" || file.kind === "logo") return;

  const [
    docCount,
    reqCount,
    dynamicReqRefs,
    annCount,
    cmpCount,
    cmpMsgCount,
    permCount,
    scheduleCount,
    formRefs,
  ] = await Promise.all([
    prisma.studentDocument.count({
      where: { OR: [{ fileId: file.id }, { fileUrl: file.id }] },
    }),
    prisma.documentRequest.count({
      where: { OR: [{ resultFileId: file.id }, { attachmentFileIds: { has: file.id } }] },
    }),
    prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "document_request"
      WHERE "dynamicData"::text LIKE ${`%${file.id}%`}
      LIMIT 1
    `,
    prisma.announcement.count({
      where: { attachmentFileIds: { has: file.id } },
    }),
    prisma.complaint.count({
      where: { attachments: { has: file.id } },
    }),
    prisma.complaintMessage.count({
      where: { attachments: { has: file.id } },
    }),
    prisma.permission.count({
      where: { ticketAttachmentId: file.id },
    }),
    prisma.studentSchedule.count({
      where: { sourceFileId: file.id },
    }),
    prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "form_submission"
      WHERE "answers"::text LIKE ${`%${file.id}%`}
      LIMIT 1
    `,
  ]);
  if (
    docCount > 0 ||
    reqCount > 0 ||
    dynamicReqRefs.length > 0 ||
    annCount > 0 ||
    cmpCount > 0 ||
    cmpMsgCount > 0 ||
    permCount > 0 ||
    scheduleCount > 0 ||
    formRefs.length > 0
  )
    return;

  await prisma.fileRecord.delete({ where: { id: file.id } }).catch(() => {});
  await deleteStorageObjects([file]);
}

export function toFileMetaDto(f: FileRecord) {
  return {
    id: f.id,
    original_filename: f.originalFilename,
    content_type: f.contentType,
    size: f.size,
    kind: f.kind,
    uploaded_by: f.uploadedById,
    created_at: f.createdAt.toISOString(),
  };
}
