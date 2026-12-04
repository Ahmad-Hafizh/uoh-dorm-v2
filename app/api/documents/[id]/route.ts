import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, conflict, forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  boundedDynamicDataSchema,
  deliverRequestToVault,
  documentRequestInclude,
  parseStatus,
  toDocumentRequestDto,
  validateIqomahConstraint,
} from "@/lib/server/documents";
import { removeFileIfUnreferenced } from "@/lib/server/files";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  status: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(2000).nullish(),
  admin_note: z.string().trim().max(2000).nullish(),
  attachment_file_ids: z.array(z.string().trim().min(1).max(128)).max(10).optional(),
  dynamic_data: boundedDynamicDataSchema.nullish(),
  result_file_id: z.string().trim().min(1).max(128).nullish(),
});

async function loadRequest(id: string) {
  const row = await prisma.documentRequest.findUnique({
    where: { id },
    include: documentRequestInclude,
  });
  if (!row) throw notFound("Document request not found");
  return row;
}

/** GET /api/documents/[id] — IDOR-protected request detail. */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";
  const row = await loadRequest((await params).id);
  if (!isStaff && row.studentId !== session.user.id) {
    throw forbidden("You do not have access to this document request");
  }
  return NextResponse.json(toDocumentRequestDto(row));
});

/**
 * PATCH /api/documents/[id]:
 * - STUDENT: edit notes/attachments/dynamic_data or set status=cancelled ONLY on own PENDING requests.
 * - STAFF/ADMIN: update status (PENDING → APPROVED → IN_PROGRESS → COMPLETED / REJECTED),
 *   set admin_note, attach result_file_id, and auto-deliver to student vault on COMPLETED.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";
  const existing = await loadRequest((await params).id);

  if (!isStaff && existing.studentId !== session.user.id) {
    throw forbidden("You do not have access to this document request");
  }

  const body = patchSchema.parse(await readJson(req));

  if (!isStaff) {
    if (body.admin_note !== undefined || body.result_file_id !== undefined) {
      throw forbidden("Students cannot set admin notes or result files");
    }
    if (existing.status !== "PENDING") {
      throw badRequest("Only pending requests can be modified or cancelled");
    }
    const nextStatus = body.status ? parseStatus(body.status) : undefined;
    if (nextStatus && nextStatus !== "CANCELLED") {
      throw forbidden("Students can only cancel pending requests");
    }

    if (body.dynamic_data !== undefined) {
      await validateIqomahConstraint(session.user.id, existing.documentType, body.dynamic_data);
    }

    const nextAttachments = body.attachment_file_ids ?? existing.attachmentFileIds;
    const nextDyn =
      body.dynamic_data !== undefined
        ? (body.dynamic_data ?? null)
        : existing.dynamicData && typeof existing.dynamicData === "object"
          ? (existing.dynamicData as Record<string, unknown>)
          : null;

    if (nextStatus !== "CANCELLED" && existing.documentType.requiresAttachment && nextAttachments.length === 0) {
      const dynFile =
        typeof nextDyn?.passport_file === "string" && nextDyn.passport_file.trim();
      if (!dynFile) {
        throw badRequest("An attachment is required for this request");
      }
    }

    const fileIdsToCheck = [...(body.attachment_file_ids ?? [])];
    if (
      typeof body.dynamic_data?.passport_file === "string" &&
      body.dynamic_data.passport_file.trim()
    ) {
      fileIdsToCheck.push(body.dynamic_data.passport_file.trim());
    }
    await assertFilesOwnedBy(fileIdsToCheck, session.user.id, false);

    // Atomic status guard prevents TOCTOU race against concurrent staff approval/completion.
    const { count } = await prisma.documentRequest.updateMany({
      where: { id: existing.id, status: "PENDING" },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(body.attachment_file_ids !== undefined
          ? { attachmentFileIds: body.attachment_file_ids }
          : {}),
        ...(body.dynamic_data !== undefined
          ? { dynamicData: (body.dynamic_data ?? undefined) as Prisma.InputJsonValue | undefined }
          : {}),
      },
    });
    if (count === 0) {
      throw conflict("Request is no longer pending");
    }
    const updated = await loadRequest(existing.id);
    return NextResponse.json(toDocumentRequestDto(updated));
  }

  // Staff / Admin update path
  const nextStatus = body.status ? parseStatus(body.status) : existing.status;
  const finalResultFileId =
    body.result_file_id !== undefined ? (body.result_file_id ?? null) : existing.resultFileId;

  if (finalResultFileId) {
    await assertFilesOwnedBy([finalResultFileId], session.user.id, true);
  }

  // Enforce required result file on COMPLETED (e.g. Softcopy Letter of Enrollment or types with requiresResultFile)
  if (nextStatus === "COMPLETED" && !finalResultFileId) {
    const dyn =
      existing.dynamicData && typeof existing.dynamicData === "object"
        ? (existing.dynamicData as Record<string, unknown>)
        : {};
    const isSoftcopyLetter =
      existing.documentType.code === "LETTER_OF_ENROLLMENT" &&
      String(dyn.delivery_method ?? "").toLowerCase() === "softcopy";
    if (isSoftcopyLetter || existing.documentType?.requiresResultFile === true) {
      throw badRequest(
        isSoftcopyLetter
          ? "A signed PDF result file must be uploaded before completing a softcopy letter"
          : "A result file must be uploaded before completing this document request",
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.documentRequest.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        handledById: session.user.id,
        ...(body.admin_note !== undefined ? { adminNote: body.admin_note } : {}),
        ...(body.result_file_id !== undefined ? { resultFileId: finalResultFileId } : {}),
      },
      include: documentRequestInclude,
    });

    if (nextStatus === "COMPLETED") {
      await deliverRequestToVault(tx, row, finalResultFileId);
    }
    return row;
  });

  return NextResponse.json(toDocumentRequestDto(updated));
});

/** DELETE /api/documents/[id] — Admin deletes any; student can delete own PENDING request. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const isAdmin = session.user.role === "ADMIN";
  const existing = await loadRequest((await params).id);

  if (!isAdmin) {
    if (existing.studentId !== session.user.id) throw forbidden();
    const { count } = await prisma.documentRequest.deleteMany({
      where: { id: existing.id, status: "PENDING" },
    });
    if (count === 0) {
      throw conflict("Only pending requests can be deleted");
    }
  } else {
    await prisma.documentRequest.delete({ where: { id: existing.id } });
  }

  const cleanupIds = [
    ...existing.attachmentFileIds,
    ...(existing.resultFileId ? [existing.resultFileId] : []),
  ];
  await Promise.allSettled(cleanupIds.map((fid) => removeFileIfUnreferenced(fid)));
  return NextResponse.json({ ok: true });
});
