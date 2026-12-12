import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, notFound, requireSession } from "@/lib/server/http";
import { canReadDocuments } from "@/lib/server/documents-rbac";
import { isStaffViewRequested } from "@/lib/server/rbac";
import { toStudentVaultDocDto } from "@/lib/server/documents";

/**
 * GET /api/documents/context — Returns student identity/vault context, residency classification,
 * 12-month completed ticket count, and active academic programs for the Syu'un Thullab service hub.
 * Students always get their own context; STAFF/ADMIN (or Hybrid in `?view=staff`) with `documents:read` may pass `?studentId=...`.
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const url = new URL(req.url);
  const requestedStudentId = url.searchParams.get("studentId")?.trim() || null;
  const wantsStaff =
    session.user.role !== "STUDENT" ||
    (url.searchParams.get("view") ?? "").toLowerCase() === "staff" ||
    Boolean(requestedStudentId && requestedStudentId !== session.user.id);

  const isStaff = wantsStaff
    ? isStaffViewRequested(req, session.user, [
        "documents:read",
        "documents:process",
        "documents:export",
      ]) || canReadDocuments(session.user)
    : false;

  if (wantsStaff && !canReadDocuments(session.user)) {
    throw forbidden("You do not have access to this student's context");
  }

  if (!isStaff && requestedStudentId && requestedStudentId !== session.user.id) {
    throw forbidden("You do not have access to this student's context");
  }

  const targetStudentId = isStaff ? requestedStudentId : session.user.id;

  const programs = await prisma.program.findMany({
    where: { active: true },
    orderBy: { nameEn: "asc" },
    select: { id: true, nameEn: true, nameAr: true },
  });

  if (!targetStudentId) {
    return NextResponse.json({
      profile: null,
      residencyType: "NONE" as const,
      residencyNumber: null,
      residencyExpiresAt: null,
      vault: {
        passport: null,
        residency: null,
        bankIban: null,
      },
      recentCompletedTickets: 0,
      programs,
    });
  }

  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setUTCFullYear(twelveMonthsAgo.getUTCFullYear() - 1);

  const [student, vaultDocs, recentCompletedTickets] = await Promise.all([
    prisma.student.findUnique({
      where: { userId: targetStudentId },
      select: {
        userId: true,
        arabicName: true,
        nationality: true,
        phone: true,
        programId: true,
        academicYear: true,
        academicStatus: true,
        residenceStatus: true,
        roomNumber: true,
        user: {
          select: {
            id: true,
            name: true,
            universityId: true,
            email: true,
          },
        },
        program: {
          select: {
            id: true,
            nameEn: true,
            nameAr: true,
          },
        },
      },
    }),
    prisma.studentDocument.findMany({
      where: {
        studentId: targetStudentId,
        isCurrent: true,
        documentType: {
          code: { in: ["PASSPORT", "RESIDENCY", "BANK_IBAN_LETTER"] },
        },
      },
      include: {
        documentType: {
          select: {
            id: true,
            code: true,
            nameEn: true,
            nameAr: true,
            hideWhenExpired: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.documentRequest.count({
      where: {
        studentId: targetStudentId,
        status: "COMPLETED",
        createdAt: { gte: twelveMonthsAgo },
        documentType: { code: { in: ["RETURN_TICKET", "ONE_WAY_TICKET"] } },
      },
    }),
  ]);

  if (isStaff && requestedStudentId && !student) {
    throw notFound("Student not found");
  }

  const passportDoc = vaultDocs.find((d) => d.documentType?.code === "PASSPORT") ?? null;
  const residencyDoc = vaultDocs.find((d) => d.documentType?.code === "RESIDENCY") ?? null;
  const bankIbanDoc = vaultDocs.find((d) => d.documentType?.code === "BANK_IBAN_LETTER") ?? null;

  const residencyNumber = residencyDoc?.number ?? null;
  const residencyExpiresAt = residencyDoc?.expiresAt
    ? residencyDoc.expiresAt.toISOString().slice(0, 10)
    : null;
  const residencyType: "IQOMAH" | "VISITOR" | "NONE" = residencyNumber?.startsWith("2")
    ? "IQOMAH"
    : residencyNumber
      ? "VISITOR"
      : "NONE";

  const profile = student
    ? {
        userId: student.userId,
        nameEn: student.user.name,
        nameAr: student.arabicName,
        universityId: student.user.universityId,
        email: student.user.email,
        nationality: student.nationality,
        phone: student.phone,
        programId: student.programId,
        program: student.program,
        academicYear: student.academicYear,
        academicStatus: student.academicStatus,
        residenceStatus: student.residenceStatus,
        roomNumber: student.roomNumber,
      }
    : null;

  return NextResponse.json({
    profile,
    residencyType,
    residencyNumber,
    residencyExpiresAt,
    vault: {
      passport: passportDoc ? toStudentVaultDocDto(passportDoc) : null,
      residency: residencyDoc ? toStudentVaultDocDto(residencyDoc) : null,
      bankIban: bankIbanDoc ? toStudentVaultDocDto(bankIbanDoc) : null,
    },
    recentCompletedTickets,
    programs,
  });
});
