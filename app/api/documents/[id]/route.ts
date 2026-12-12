import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import {
  badRequest,
  conflict,
  forbidden,
  handle,
  notFound,
  readJson,
  requireSession,
} from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  boundedDynamicDataSchema,
  deliverRequestToVault,
  documentRequestInclude,
  maybeSaveIbanToVault,
  parseStatus,
  prepareRequestDynamicData,
  toDocumentRequestDto,
  validateIqomahConstraint,
} from "@/lib/server/documents";
import {
  canDeleteDocumentRequest,
  canManageDocuments,
  canReadDocuments,
} from "@/lib/server/documents-rbac";
import { assertNotSelfAction } from "@/lib/server/rbac";
import { extractDynamicFileIds } from "@/lib/documents/service-registry";
import { removeFileIfUnreferenced } from "@/lib/server/files";

type Ctx = { params: Promise<{ id: string }> };

const optIsoDay = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Invalid calendar date")
  .nullish()
  .or(z.literal("").transform(() => null));

const patchSchema = z.object({
  status: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(2000).nullish(),
  admin_note: z.string().trim().max(2000).nullish(),
  attachment_file_ids: z.array(z.string().trim().min(1).max(128)).max(10).optional(),
  dynamic_data: boundedDynamicDataSchema.nullish(),
  result_file_id: z.string().trim().min(1).max(128).nullish(),
  new_expiry_date: optIsoDay,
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
  const canRead = canReadDocuments(session.user);
  const row = await loadRequest((await params).id);
  if (!canRead && row.studentId !== session.user.id) {
    throw forbidden("You do not have access to this document request");
  }
  return NextResponse.json(toDocumentRequestDto(row));
});

/**
 * PATCH /api/documents/[id]:
 * - STUDENT: edit notes/attachments/dynamic_data or set status=cancelled ONLY on own PENDING requests.
 * - STAFF/ADMIN: update status (PENDING → APPROVED → IN_PROGRESS → COMPLETED / REJECTED),
 *   set admin_note, attach result_file_id, optional new_expiry_date, and auto-deliver to student vault on COMPLETED.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canProcess = canManageDocuments(session.user);
  const existing = await loadRequest((await params).id);
  const isOwner = existing.studentId === session.user.id;

  if (!canProcess && !isOwner) {
    throw forbidden("You do not have access to this document request");
  }

  const body = patchSchema.parse(await readJson(req));
  const url = new URL(req.url);
  const viewStaffRequested = (url.searchParams.get("view") ?? "").toLowerCase() === "staff";
  const hasStaffFields =
    body.admin_note !== undefined ||
    body.result_file_id !== undefined ||
    body.new_expiry_date !== undefined;
  const parsedStatus = body.status ? parseStatus(body.status) : undefined;
  const isStaffStatusMutation = parsedStatus !== undefined && parsedStatus !== "CANCELLED";

  // Determine whether caller is performing a staff processing action vs student self-edit/cancel
  const isStaffAction = !isOwner || viewStaffRequested || hasStaffFields || isStaffStatusMutation;

  if (isStaffAction) {
    if (!canProcess) {
      throw forbidden("Insufficient permissions to process document requests");
    }
    const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
    if (selfBlocked) return selfBlocked;
  }

  if (!isStaffAction) {
    if (
      body.admin_note !== undefined ||
      body.result_file_id !== undefined ||
      body.new_expiry_date !== undefined
    ) {
      throw forbidden("Students cannot set admin notes, result files, or expiry dates");
    }
    if (existing.status !== "PENDING") {
      throw badRequest("Only pending requests can be modified or cancelled");
    }
    const nextStatus = body.status ? parseStatus(body.status) : undefined;
    if (nextStatus && nextStatus !== "CANCELLED") {
      throw forbidden("Students can only cancel pending requests");
    }

    const existingDynObj =
      existing.dynamicData &&
      typeof existing.dynamicData === "object" &&
      !Array.isArray(existing.dynamicData)
        ? (existing.dynamicData as Record<string, unknown>)
        : null;

    let validatedDynamicData: Record<string, unknown> | undefined;
    if (body.dynamic_data !== undefined) {
      validatedDynamicData = prepareRequestDynamicData(
        existing.documentType.code,
        body.dynamic_data,
      );
      if (nextStatus !== "CANCELLED") {
        await validateIqomahConstraint(
          session.user.id,
          existing.documentType,
          validatedDynamicData,
        );
      }
    }

    const nextDyn = validatedDynamicData !== undefined ? validatedDynamicData : existingDynObj;
    const oldDynFileIds = new Set(extractDynamicFileIds(existingDynObj));
    const nextDynFileIds = extractDynamicFileIds(nextDyn);
    const baseManualAttachments =
      body.attachment_file_ids !== undefined
        ? body.attachment_file_ids
        : existing.attachmentFileIds.filter((id) => !oldDynFileIds.has(id));
    const nextAttachments = [...new Set([...baseManualAttachments, ...nextDynFileIds])];

    if (
      nextStatus !== "CANCELLED" &&
      existing.documentType.requiresAttachment &&
      nextAttachments.length === 0
    ) {
      throw badRequest("An attachment is required for this request");
    }

    const shouldUpdateAttachments =
      body.attachment_file_ids !== undefined || body.dynamic_data !== undefined;
    if (shouldUpdateAttachments) {
      await assertFilesOwnedBy(nextAttachments, session.user.id, false);
    }

    // Atomic status guard prevents TOCTOU race against concurrent staff approval/completion.
    const { count } = await prisma.documentRequest.updateMany({
      where: { id: existing.id, status: "PENDING" },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        ...(shouldUpdateAttachments ? { attachmentFileIds: nextAttachments } : {}),
        ...(validatedDynamicData !== undefined
          ? { dynamicData: validatedDynamicData as Prisma.InputJsonValue }
          : {}),
      },
    });
    if (count === 0) {
      throw conflict("Request is no longer pending");
    }

    if (validatedDynamicData !== undefined && nextStatus !== "CANCELLED") {
      await maybeSaveIbanToVault(
        session.user.id,
        existing.documentType.code,
        validatedDynamicData,
      );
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
      await deliverRequestToVault(tx, row, finalResultFileId, body.new_expiry_date ?? null);
    }
    return row;
  });

  return NextResponse.json(toDocumentRequestDto(updated));
});

/** DELETE /api/documents/[id] — Admin deletes any; student can delete own PENDING request. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const existing = await loadRequest((await params).id);

  if (!canDeleteDocumentRequest(session.user, existing)) {
    if (session.user.role !== "ADMIN" && existing.studentId !== session.user.id) {
      throw forbidden();
    }
    throw conflict("Only pending requests can be deleted");
  }

  if (session.user.role === "ADMIN") {
    await prisma.documentRequest.delete({ where: { id: existing.id } });
  } else {
    const { count } = await prisma.documentRequest.deleteMany({
      where: { id: existing.id, status: "PENDING" },
    });
    if (count === 0) {
      throw conflict("Only pending requests can be deleted");
    }
  }

  const cleanupIds = [
    ...existing.attachmentFileIds,
    ...(existing.resultFileId ? [existing.resultFileId] : []),
  ];
  await Promise.allSettled(cleanupIds.map((fid) => removeFileIfUnreferenced(fid)));
  return NextResponse.json({ ok: true });
});
