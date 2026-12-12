import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import {
  assertFilesOwnedBy,
  createStudentDocSchema,
  toStudentVaultDocDto,
} from "@/lib/server/documents";
import { getProfileEditPolicy } from "@/lib/server/profile-edit-policy";
import { hasAnyScope } from "@/lib/rbac-shared";
import { assertNotSelfAction, isStaffViewRequested } from "@/lib/server/rbac";

const CORE_MANAGED_CODES = new Set(["PASSPORT", "RESIDENCY", "UNIVERSITY_CARD"]);

/**
 * GET /api/student-documents — student's extra/custom & fulfilled vault documents.
 * Core Passport/Residency/University Card are returned by /api/students/me; this route returns
 * all other active vault docs for the signed-in student (or for `?studentId=` when called by staff).
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff = isStaffViewRequested(req, session.user, [
    "documents:read",
    "students:read_sensitive",
  ]);
  const url = new URL(req.url);
  const requestedStudentId = isStaff ? url.searchParams.get("studentId")?.trim() || null : null;
  if (requestedStudentId && requestedStudentId !== session.user.id) {
    const targetStudent = await prisma.student.findFirst({
      where: { userId: requestedStudentId, user: { role: "STUDENT" } },
      select: { userId: true },
    });
    if (!targetStudent) throw notFound("Student not found");
  }
  const studentId = requestedStudentId ?? session.user.id;

  const docs = await prisma.studentDocument.findMany({
    where: {
      studentId,
      isCurrent: true,
      OR: [
        { documentTypeId: null },
        { documentType: { code: { notIn: [...CORE_MANAGED_CODES] } } },
      ],
    },
    include: {
      documentType: {
        select: { id: true, code: true, nameEn: true, nameAr: true, hideWhenExpired: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(docs.map(toStudentVaultDocDto));
});

/** POST /api/student-documents — add a custom or catalog document to the student's vault. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = await readJson(req);
  const parsed = createStudentDocSchema.parse(body);
  const bodyStudentId =
    typeof body.studentId === "string" && body.studentId.trim() ? body.studentId.trim() : null;
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const isStaffAction =
    session.user.role !== "STUDENT" ||
    viewStaff ||
    Boolean(bodyStudentId && bodyStudentId !== session.user.id);

  if (isStaffAction && !hasAnyScope(session.user, ["documents:process", "students:manage"])) {
    throw forbidden("Insufficient permissions");
  }

  if (!isStaffAction && !(await getProfileEditPolicy()).allowDocumentsUpload) {
    throw forbidden("Document uploads are currently locked by administration");
  }

  const targetStudentId =
    isStaffAction && bodyStudentId ? bodyStudentId : session.user.id;

  if (isStaffAction) {
    const selfBlocked = assertNotSelfAction(session.user, targetStudentId);
    if (selfBlocked) return selfBlocked;
  }

  if (isStaffAction && targetStudentId !== session.user.id) {
    const targetStudent = await prisma.student.findFirst({
      where: { userId: targetStudentId, user: { role: "STUDENT" } },
      select: { userId: true },
    });
    if (!targetStudent) throw notFound("Student not found");
  }

  const isStaff = isStaffAction;

  let allowMultiple = true;
  if (parsed.documentTypeId) {
    const dt = await prisma.documentType.findUnique({ where: { id: parsed.documentTypeId } });
    if (!dt || !dt.active) throw badRequest("Invalid or inactive document type");
    if (!isStaff && (!dt.canSelfUpload || CORE_MANAGED_CODES.has(dt.code))) {
      throw forbidden("This document type cannot be added directly");
    }
    allowMultiple = dt.allowMultiple;
  }

  if (parsed.fileId) {
    await assertFilesOwnedBy([parsed.fileId], session.user.id, isStaff);
  }

  // Students cannot set globally unique document numbers on catalog document types
  // (prevents cross-student 409 P2002 existence oracle and number squatting).
  const safeNumber = !isStaff && parsed.documentTypeId ? null : (parsed.number ?? null);

  const created = await prisma.$transaction(async (tx) => {
    if (parsed.documentTypeId && !allowMultiple) {
      await tx.studentDocument.updateMany({
        where: {
          studentId: targetStudentId,
          documentTypeId: parsed.documentTypeId,
          isCurrent: true,
        },
        data: { isCurrent: false },
      });
    }
    return tx.studentDocument.create({
      data: {
        studentId: targetStudentId,
        documentTypeId: parsed.documentTypeId ?? null,
        customName: parsed.documentTypeId ? null : (parsed.customName ?? null),
        source: isStaff ? "STAFF_ENTRY" : "SELF_UPLOAD",
        isCurrent: true,
        number: safeNumber,
        issuedAt: parsed.issuedAt ?? null,
        expiresAt: parsed.expiresAt ?? null,
        issuedBy: parsed.issuedBy ?? null,
        fileId: parsed.fileId ?? null,
        fileUrl: parsed.fileId ?? null,
      },
      include: {
        documentType: {
          select: { id: true, code: true, nameEn: true, nameAr: true, hideWhenExpired: true },
        },
      },
    });
  });

  return NextResponse.json(toStudentVaultDocDto(created), { status: 201 });
});
