import prisma from "@/lib/prisma";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { badRequest, forbidden, handle, requireSession } from "@/lib/server/http";
import {
  documentRequestInclude,
  parseStatus,
  type StudentRequestSnapshot,
} from "@/lib/server/documents";
import { canExportDocuments } from "@/lib/server/documents-rbac";
import {
  formatDynamicDataSummary,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseQueryDay(raw: string, bound: "start" | "end", field: string): Date {
  const trimmed = raw.trim();
  if (!ISO_DAY_RE.test(trimmed)) {
    throw badRequest(`${field}: must be YYYY-MM-DD`);
  }
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(
    Date.UTC(y, m - 1, d, bound === "end" ? 23 : 0, bound === "end" ? 59 : 0, bound === "end" ? 59 : 0, bound === "end" ? 999 : 0),
  );
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw badRequest(`${field}: invalid calendar date`);
  }
  return dt;
}

const STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  PENDING: { en: "Pending", ar: "قيد الانتظار" },
  APPROVED: { en: "Approved", ar: "تمت الموافقة" },
  IN_PROGRESS: { en: "In Progress", ar: "قيد التنفيذ" },
  COMPLETED: { en: "Completed", ar: "مكتمل" },
  REJECTED: { en: "Rejected", ar: "مرفوض" },
  CANCELLED: { en: "Cancelled", ar: "ملغي" },
};

const CATEGORY_LABELS: Record<string, { en: string; ar: string }> = {
  TRAVEL: { en: "Travel", ar: "السفر والتذاكر" },
  FINANCIAL: { en: "Financial", ar: "الشؤون المالية" },
  IMMIGRATION: { en: "Immigration", ar: "الجوازات والإقامة" },
  ACADEMIC: { en: "Academic", ar: "الشؤون الأكاديمية" },
  GENERAL: { en: "General", ar: "خدمات عامة" },
};

const RESIDENCY_TYPE_LABELS: Record<string, { en: string; ar: string }> = {
  IQOMAH: { en: "Iqama", ar: "إقامة" },
  VISITOR: { en: "Visitor ID", ar: "هوية زائر" },
  NONE: { en: "None", ar: "لا يوجد" },
};

function csvCell(v: unknown): string {
  return '"' + String(v ?? "").replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
}

function asSnapshot(raw: unknown): Partial<StudentRequestSnapshot> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as Partial<StudentRequestSnapshot>;
}

/**
 * GET /api/documents/export — Staff/Admin CSV export of filtered DocumentRequest rows.
 * Supports query params: status, category, documentTypeId, code, search, from, to, lang (en|ar).
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  if (!canExportDocuments(session.user)) {
    throw forbidden();
  }

  const url = new URL(req.url);
  const sp = url.searchParams;
  const lang: "en" | "ar" = sp.get("lang")?.trim().toLowerCase() === "ar" ? "ar" : "en";

  const where: Prisma.DocumentRequestWhereInput = {};
  const docTypeWhere: Prisma.DocumentTypeWhereInput = {};

  const statusParam = sp.get("status")?.trim();
  if (statusParam && statusParam.toUpperCase() !== "ALL") {
    const statuses = statusParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => parseStatus(s));
    if (statuses.length === 1) {
      where.status = statuses[0];
    } else if (statuses.length > 1) {
      where.status = { in: statuses };
    }
  }

  const categoryParam = sp.get("category")?.trim();
  if (categoryParam && categoryParam.toUpperCase() !== "ALL") {
    docTypeWhere.category = categoryParam.toUpperCase();
  }

  const documentTypeIdParam = sp.get("documentTypeId")?.trim();
  if (documentTypeIdParam && documentTypeIdParam.toUpperCase() !== "ALL") {
    where.documentTypeId = documentTypeIdParam;
  }

  const codeParam = sp.get("code")?.trim();
  if (codeParam && codeParam.toUpperCase() !== "ALL") {
    const canonical = toCatalogServiceCode(codeParam);
    docTypeWhere.OR = [{ code: canonical }, { code: codeParam }];
  }

  if (Object.keys(docTypeWhere).length > 0) {
    where.documentType = docTypeWhere;
  }

  const fromParam = sp.get("from")?.trim();
  const toParam = sp.get("to")?.trim();
  if (fromParam || toParam) {
    where.createdAt = {
      ...(fromParam ? { gte: parseQueryDay(fromParam, "start", "from") } : {}),
      ...(toParam ? { lte: parseQueryDay(toParam, "end", "to") } : {}),
    };
  }

  const searchParam = sp.get("search")?.trim();
  if (searchParam) {
    where.OR = [
      { notes: { contains: searchParam, mode: "insensitive" } },
      { adminNote: { contains: searchParam, mode: "insensitive" } },
      { student: { user: { name: { contains: searchParam, mode: "insensitive" } } } },
      { student: { arabicName: { contains: searchParam, mode: "insensitive" } } },
      { student: { user: { universityId: { contains: searchParam, mode: "insensitive" } } } },
      { documentType: { nameEn: { contains: searchParam, mode: "insensitive" } } },
      { documentType: { nameAr: { contains: searchParam, mode: "insensitive" } } },
      { documentType: { code: { contains: searchParam, mode: "insensitive" } } },
    ];
  }

  const rows = await prisma.documentRequest.findMany({
    where,
    include: documentRequestInclude,
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  // Fallback residency lookup for legacy requests that predate studentSnapshot
  const missingSnapshotStudentIds = [
    ...new Set(
      rows
        .filter((r) => !asSnapshot(r.studentSnapshot))
        .map((r) => r.studentId),
    ),
  ];

  const liveResidencyByStudent = new Map<
    string,
    { number: string | null; expiresAt: Date | null }
  >();
  if (missingSnapshotStudentIds.length > 0) {
    const residencies = await prisma.studentDocument.findMany({
      where: {
        studentId: { in: missingSnapshotStudentIds },
        isCurrent: true,
        documentType: { code: "RESIDENCY" },
      },
      select: { studentId: true, number: true, expiresAt: true },
      orderBy: { updatedAt: "desc" },
    });
    for (const doc of residencies) {
      if (!liveResidencyByStudent.has(doc.studentId)) {
        liveResidencyByStudent.set(doc.studentId, {
          number: doc.number,
          expiresAt: doc.expiresAt,
        });
      }
    }
  }

  const headers =
    lang === "ar"
      ? [
          "رقم الطلب",
          "تاريخ الإنشاء",
          "الحالة",
          "التصنيف",
          "رمز الخدمة",
          "اسم الخدمة",
          "اسم الطالب (إنجليزي)",
          "اسم الطالب (عربي)",
          "الرقم الجامعي",
          "نوع الإقامة",
          "رقم الإقامة / الزائر",
          "تاريخ انتهاء الإقامة",
          "الجنسية",
          "رقم الجوال",
          "البرنامج",
          "ملخص التفاصيل",
          "ملاحظات الطالب",
          "ملاحظات الإدارة",
          "تم بواسطة",
          "آخر تحديث",
        ]
      : [
          "Request ID",
          "Created At",
          "Status",
          "Category",
          "Service Code",
          "Service Name",
          "Student Name (EN)",
          "Student Name (AR)",
          "University ID",
          "Residency Type",
          "Residency Number",
          "Residency Expiry",
          "Nationality",
          "Phone",
          "Program",
          "Details Summary",
          "Student Notes",
          "Admin Note",
          "Handled By",
          "Updated At",
        ];

  const lines: string[] = [headers.map(csvCell).join(",")];

  for (const r of rows) {
    const snap = asSnapshot(r.studentSnapshot);
    const liveResidency = !snap ? liveResidencyByStudent.get(r.studentId) : undefined;

    const studentNameEn = snap?.nameEn ?? r.student.user.name ?? "";
    const studentNameAr = snap?.nameAr ?? r.student.arabicName ?? "";
    const universityId = snap?.universityId ?? r.student.user.universityId ?? "";

    const residencyNumber = snap?.residencyNumber ?? liveResidency?.number ?? "";
    const rawResidencyType =
      snap?.residencyType ??
      (residencyNumber
        ? residencyNumber.startsWith("2")
          ? "IQOMAH"
          : "VISITOR"
        : "NONE");
    const residencyTypeLabel =
      RESIDENCY_TYPE_LABELS[rawResidencyType]?.[lang] ?? rawResidencyType;
    const residencyExpiry =
      snap?.residencyExpiresAt ??
      (liveResidency?.expiresAt ? liveResidency.expiresAt.toISOString().slice(0, 10) : "");

    const nationality = snap?.nationality ?? r.student.nationality ?? "";
    const phone = snap?.phone ?? r.student.phone ?? "";
    const program =
      lang === "ar"
        ? (snap?.programNameAr ?? r.student.program?.nameAr ?? snap?.programName ?? r.student.program?.nameEn ?? "")
        : (snap?.programName ?? r.student.program?.nameEn ?? snap?.programNameAr ?? r.student.program?.nameAr ?? "");

    const dyn =
      r.dynamicData && typeof r.dynamicData === "object" && !Array.isArray(r.dynamicData)
        ? (r.dynamicData as Record<string, unknown>)
        : null;
    const detailsSummary = formatDynamicDataSummary(r.documentType.code, dyn, lang);

    const statusLabel = STATUS_LABELS[r.status]?.[lang] ?? r.status;
    const categoryLabel =
      CATEGORY_LABELS[r.documentType.category]?.[lang] ?? r.documentType.category;
    const serviceName =
      lang === "ar"
        ? (r.documentType.nameAr || r.documentType.nameEn)
        : r.documentType.nameEn;

    const rowCells = [
      r.id,
      r.createdAt.toISOString(),
      statusLabel,
      categoryLabel,
      r.documentType.code,
      serviceName,
      studentNameEn,
      studentNameAr,
      universityId,
      residencyTypeLabel,
      residencyNumber,
      residencyExpiry,
      nationality,
      phone,
      program,
      detailsSummary,
      r.notes ?? "",
      r.adminNote ?? "",
      r.handledBy?.name ?? "",
      r.updatedAt.toISOString(),
    ];

    lines.push(rowCells.map(csvCell).join(","));
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="student-services-${dateTag}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
