import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, readJson, requireSession } from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  requireOwnStudentDoc,
  toStudentVaultDocDto,
  updateStudentDocSchema,
} from "@/lib/server/documents";
import { removeFileIfUnreferenced } from "@/lib/server/files";
import { getProfileEditPolicy } from "@/lib/server/profile-edit-policy";
import { hasAnyScope } from "@/lib/rbac-shared";
import { assertNotSelfAction } from "@/lib/server/rbac";

type Ctx = { params: Promise<{ id: string }> };

const PROTECTED_CORE_CODES = new Set(["PASSPORT", "RESIDENCY", "UNIVERSITY_CARD"]);

async function assertStudentCanMutateDoc(
  existing: Awaited<ReturnType<typeof requireOwnStudentDoc>>,
) {
  if (!(await getProfileEditPolicy()).allowDocumentsUpload) {
    throw forbidden("Document uploads are currently locked by administration");
  }
  if (existing.documentType && PROTECTED_CORE_CODES.has(existing.documentType.code)) {
    throw forbidden("Core identity documents must be updated through official channels");
  }
  if (existing.documentType && !existing.documentType.canSelfUpload) {
    throw forbidden("This document type cannot be modified directly by students");
  }
  if (existing.source === "REQUEST_FULFILLED" || existing.source === "STAFF_ENTRY") {
    throw forbidden("Official or staff-issued documents cannot be modified or deleted by students");
  }
}

/** PATCH /api/student-documents/[id] — update file/details on a custom vault document (IDOR-protected). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canManage = hasAnyScope(session.user, ["documents:process", "students:manage"]);
  const existing = await requireOwnStudentDoc((await params).id, session.user.id, canManage);
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const isStaffAction = existing.studentId !== session.user.id || viewStaff || session.user.role !== "STUDENT";

  if (isStaffAction) {
    if (!canManage) throw forbidden("Insufficient permissions");
    const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
    if (selfBlocked) return selfBlocked;
  } else {
    await assertStudentCanMutateDoc(existing);
  }
  const isStaff = isStaffAction;

  const parsed = updateStudentDocSchema.parse(await readJson(req));
  if (parsed.fileId) {
    await assertFilesOwnedBy([parsed.fileId], session.user.id, isStaff);
  }

  // Prevent cross-student unique-number oracle/squatting on catalog document types.
  const canUpdateNumber = isStaff || !existing.documentTypeId;

  const updated = await prisma.studentDocument.update({
    where: { id: existing.id },
    data: {
      ...(parsed.customName !== undefined ? { customName: parsed.customName } : {}),
      ...(canUpdateNumber && parsed.number !== undefined ? { number: parsed.number } : {}),
      ...(parsed.issuedAt !== undefined ? { issuedAt: parsed.issuedAt } : {}),
      ...(parsed.expiresAt !== undefined ? { expiresAt: parsed.expiresAt } : {}),
      ...(parsed.issuedBy !== undefined ? { issuedBy: parsed.issuedBy } : {}),
      ...(parsed.fileId !== undefined
        ? { fileId: parsed.fileId ?? null, fileUrl: parsed.fileId ?? null }
        : {}),
    },
    include: {
      documentType: {
        select: { id: true, code: true, nameEn: true, nameAr: true, hideWhenExpired: true },
      },
    },
  });

  if (parsed.fileId !== undefined && existing.fileId && existing.fileId !== parsed.fileId) {
    await removeFileIfUnreferenced(existing.fileId);
  }

  return NextResponse.json(toStudentVaultDocDto(updated));
});

/** DELETE /api/student-documents/[id] — remove a custom vault document (IDOR-protected). */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canManage = hasAnyScope(session.user, ["documents:process", "students:manage"]);
  const existing = await requireOwnStudentDoc((await params).id, session.user.id, canManage);
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const isStaffAction = existing.studentId !== session.user.id || viewStaff || session.user.role !== "STUDENT";

  if (isStaffAction) {
    if (!canManage) throw forbidden("Insufficient permissions");
    const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
    if (selfBlocked) return selfBlocked;
  } else {
    await assertStudentCanMutateDoc(existing);
  }

  await prisma.studentDocument.delete({ where: { id: existing.id } });
  await removeFileIfUnreferenced(existing.fileId ?? existing.fileUrl);
  return NextResponse.json({ ok: true });
});
