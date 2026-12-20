import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, HttpError, requireSession } from "@/lib/server/http";
import { hasAnyStaffAccess, hasScope } from "@/lib/rbac-shared";
import { getStorage } from "@/lib/server/storage";
import {
  detectAllowedMime,
  MAX_FILE_BYTES,
  MAX_PDF_FILE_BYTES,
  MAX_SCHEDULE_FILE_BYTES,
  MAX_STUDENT_FILES,
  MAX_STUDENT_STORAGE_BYTES,
  MAX_UPLOAD_BODY_BYTES,
  sanitizeFilename,
  sanitizeKind,
  toFileMetaDto,
} from "@/lib/server/files";

/**
 * POST /api/files/upload — multipart/form-data upload (`file` + optional `kind`).
 * Rejects oversized requests before buffering, enforces per-student storage quotas,
 * validates magic bytes + 4.5 MB cap, writes to active storage adapter (GDrive or Local),
 * and rolls back the storage object if DB recording fails.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();

  const contentLength = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BODY_BYTES) {
    throw new HttpError(413, "Request body exceeds maximum upload size");
  }

  const form = await req.formData().catch(() => null);
  if (!form) throw badRequest("Expected multipart/form-data");

  const entry = form.get("file");
  if (!(entry instanceof File)) throw badRequest("file: required");
  if (entry.size <= 0) throw badRequest("file: empty file");
  if (entry.size > MAX_FILE_BYTES) {
    throw badRequest("file: exceeds 4.5 MB maximum size");
  }

  const rawKind = typeof form.get("kind") === "string" ? String(form.get("kind")) : "general";
  let kind = sanitizeKind(rawKind);

  // Scope-based authorization for privileged upload kinds (supports Hybrid Student staff).
  if ((kind === "letterhead" || kind === "logo") && !hasScope(session.user, "settings:dorm_manage")) {
    kind = "document";
  } else if (
    (kind === "request_result" || kind === "result-letter") &&
    !hasScope(session.user, "documents:process")
  ) {
    kind = "document";
  } else if (
    (kind === "announcement" || kind === "announcements") &&
    !hasScope(session.user, "announcements:manage")
  ) {
    kind = "document";
  }

  const isOperationalUpload =
    hasAnyStaffAccess(session.user) &&
    (kind === "letterhead" ||
      kind === "logo" ||
      kind === "request_result" ||
      kind === "result-letter" ||
      kind === "announcement" ||
      kind === "announcements" ||
      kind === "complaint" ||
      kind === "permission_ticket");

  if (session.user.role === "STUDENT" && !isOperationalUpload) {
    const usage = await prisma.fileRecord.aggregate({
      where: { uploadedById: session.user.id },
      _count: { id: true },
      _sum: { size: true },
    });
    if (
      usage._count.id >= MAX_STUDENT_FILES ||
      (usage._sum.size ?? 0) + entry.size > MAX_STUDENT_STORAGE_BYTES
    ) {
      throw new HttpError(413, "Storage quota exceeded; remove unused files or contact staff");
    }
  }

  const buffer = Buffer.from(await entry.arrayBuffer());
  const contentType = detectAllowedMime(buffer);
  if (!contentType) {
    throw badRequest("file: only JPEG, PNG, GIF, WebP, and PDF files are allowed");
  }

  if (kind === "schedule") {
    if (contentType !== "application/pdf") {
      throw badRequest("file: schedule uploads must be PDF files");
    }
    if (buffer.length > MAX_SCHEDULE_FILE_BYTES) {
      throw badRequest("file: schedule PDF exceeds 2 MB maximum size");
    }
  } else if (contentType === "application/pdf" && buffer.length > MAX_PDF_FILE_BYTES) {
    throw badRequest("file: PDF exceeds 4.5 MB maximum size");
  }

  const originalFilename = sanitizeFilename(entry.name || "upload");
  const storage = getStorage();
  const { storageKey } = await storage.upload({
    buffer,
    filename: `${Date.now()}_${originalFilename}`,
    contentType,
  });

  try {
    const record = await prisma.fileRecord.create({
      data: {
        provider: storage.provider,
        storageKey,
        originalFilename,
        contentType,
        size: buffer.length,
        kind,
        uploadedById: session.user.id,
      },
    });
    return NextResponse.json(toFileMetaDto(record), { status: 201 });
  } catch (err) {
    await storage.remove(storageKey).catch(() => {});
    throw err;
  }
});
