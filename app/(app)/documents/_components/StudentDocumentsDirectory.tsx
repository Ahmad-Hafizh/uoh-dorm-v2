"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileThumb } from "@/components/shared/FilePreview";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { AlertTriangle, Download, FileText, Search } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentTypeItem, StudentProfile } from "../_lib/types";

/** Core vault document tabs shown by default (extended automatically by catalog types from API). */
const DEFAULT_VAULT_TABS: DocumentTypeItem[] = [
  {
    id: "vault-passport",
    code: "PASSPORT",
    nameEn: "Passport",
    nameAr: "جواز السفر",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: true,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: true,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: true,
  },
  {
    id: "vault-residency",
    code: "RESIDENCY",
    nameEn: "Iqomah / Visa",
    nameAr: "الإقامة / الهوية",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: true,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: true,
    hasIssueDate: false,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "vault-univ-card",
    code: "UNIVERSITY_CARD",
    nameEn: "University Card",
    nameAr: "البطاقة الجامعية",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: false,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: false,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "vault-iban",
    code: "BANK_IBAN_LETTER",
    nameEn: "Bank IBAN",
    nameAr: "الآيبان البنكي",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: false,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  {
    id: "vault-hs-cert",
    code: "HIGH_SCHOOL_CERTIFICATE",
    nameEn: "High School Cert",
    nameAr: "شهادة الثانوية",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: false,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  {
    id: "vault-photo",
    code: "PHOTO",
    nameEn: "Photo",
    nameAr: "الصورة الشخصية",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: false,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  {
    id: "vault-exit-reentry",
    code: "EXIT_REENTRY_VISA",
    nameEn: "Exit / Re-Entry Visa",
    nameAr: "تأشيرة خروج وعودة",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: true,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: true,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "vault-enrollment",
    code: "LETTER_OF_ENROLLMENT",
    nameEn: "Letter of Enrollment",
    nameAr: "خطاب قيد",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: true,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: true,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  {
    id: "vault-return-ticket",
    code: "RETURN_TICKET",
    nameEn: "Return Ticket",
    nameAr: "تذكرة سفر",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
];

interface ResolvedStudentDoc {
  number: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  issuedBy: string | null;
  fileRef: string | null;
  fileRefs: string[];
  residencyType?: string | null;
}

function isExpired(dateStr?: string | null): boolean {
  const days = daysUntil(dateStr);
  return days !== null && days < 0;
}

function resolveDocForStudent(s: StudentProfile, dt: DocumentTypeItem): ResolvedStudentDoc {
  const matches = (s.documents ?? []).filter((d) => {
    const typeMatch =
      (d.documentTypeId && d.documentTypeId === dt.id) ||
      (d.type && d.type.toUpperCase() === dt.code.toUpperCase());
    if (!typeMatch) return false;
    // Automatically hide expired documents for types configured with hideWhenExpired = true
    if (dt.hideWhenExpired && isExpired(d.expiresAt)) return false;
    return true;
  });
  const fromList = matches[0];
  const allFileRefs = matches
    .map((d) => d.fileId ?? d.fileUrl)
    .filter((v): v is string => !!v);

  const wrap = (
    base: Omit<ResolvedStudentDoc, "fileRefs">,
  ): ResolvedStudentDoc => ({
    ...base,
    fileRefs: allFileRefs.length > 0 ? allFileRefs : base.fileRef ? [base.fileRef] : [],
  });

  switch (dt.code) {
    case "PASSPORT":
      return wrap({
        number: fromList?.number ?? s.passportNumber ?? s.passport_number ?? null,
        issuedAt: fromList?.issuedAt ?? s.passportIssueDate ?? s.passport_issue_date ?? null,
        expiresAt: fromList?.expiresAt ?? s.passportExpiry ?? s.passport_expiry ?? null,
        issuedBy: fromList?.issuedBy ?? s.passportIssuingOffice ?? s.passport_issuing_office ?? null,
        fileRef: fromList?.fileId ?? fromList?.fileUrl ?? s.passport_file_id ?? null,
      });
    case "RESIDENCY":
      return wrap({
        number: fromList?.number ?? s.residencyNumber ?? s.residency_number ?? null,
        issuedAt: fromList?.issuedAt ?? null,
        expiresAt: fromList?.expiresAt ?? s.residencyExpiry ?? s.residency_expiry ?? null,
        issuedBy: null,
        fileRef:
          fromList?.fileId ?? fromList?.fileUrl ?? s.residency_file_id ?? s.iqomah_file_id ?? null,
        residencyType: s.residencyType ?? s.residency_type ?? null,
      });
    case "UNIVERSITY_CARD":
      return wrap({
        number: null,
        issuedAt:
          fromList?.issuedAt ?? s.universityCardIssueDate ?? s.university_card_issue_date ?? null,
        expiresAt:
          fromList?.expiresAt ?? s.universityCardExpiry ?? s.university_card_expiry ?? null,
        issuedBy: null,
        fileRef:
          fromList?.fileId ??
          fromList?.fileUrl ??
          s.universityCardUrl ??
          s.university_card_url ??
          null,
      });
    case "BANK_IBAN_LETTER":
      return wrap({
        number: fromList?.number ?? null,
        issuedAt: fromList?.issuedAt ?? null,
        expiresAt: fromList?.expiresAt ?? null,
        issuedBy: fromList?.issuedBy ?? null,
        fileRef:
          fromList?.fileId ??
          fromList?.fileUrl ??
          s.bankIbanLetterUrl ??
          s.bank_iban_letter_url ??
          null,
      });
    case "HIGH_SCHOOL_CERTIFICATE":
      return wrap({
        number: fromList?.number ?? null,
        issuedAt: fromList?.issuedAt ?? null,
        expiresAt: fromList?.expiresAt ?? null,
        issuedBy: fromList?.issuedBy ?? null,
        fileRef:
          fromList?.fileId ??
          fromList?.fileUrl ??
          s.highSchoolCertificateUrl ??
          s.high_school_certificate_url ??
          null,
      });
    case "PHOTO":
      return wrap({
        number: null,
        issuedAt: null,
        expiresAt: null,
        issuedBy: null,
        fileRef: fromList?.fileId ?? fromList?.fileUrl ?? s.photoUrl ?? s.photo_url ?? null,
      });
    default:
      return wrap({
        number: fromList?.number ?? null,
        issuedAt: fromList?.issuedAt ?? null,
        expiresAt: fromList?.expiresAt ?? null,
        issuedBy: fromList?.issuedBy ?? null,
        fileRef: fromList?.fileId ?? fromList?.fileUrl ?? null,
      });
  }
}

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function ExpiryCell({ date, ar }: { date?: string | null; ar: boolean }) {
  if (!date) return <span className="text-slate-400">—</span>;
  const days = daysUntil(date);
  const formatted = String(date).slice(0, 10);
  if (days !== null && days < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 tabular-nums">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {formatted} ({ar ? "منتهي" : "Expired"})
      </span>
    );
  }
  if (days !== null && days <= 30) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 tabular-nums">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {formatted} ({days}d)
      </span>
    );
  }
  return <span className="text-[13px] text-slate-700 tabular-nums">{formatted}</span>;
}

/**
 * Admin / Staff Tab 2: Student Documents by Document Type.
 * Each sub-tab represents a DocumentType (Passport, Iqomah, University Card, IBAN, custom types...)
 * and renders a clean, focused table showing only that document type's columns per student.
 */
export function StudentDocumentsDirectory({ state }: { state: DocumentsPageState }) {
  const { studentsList, documentTypes, lang, t } = state;
  const ar = lang === "ar";

  // Build available document-type tabs from catalog (falling back to defaults before API is live)
  const docTabs = useMemo<DocumentTypeItem[]>(() => {
    const fromCatalog = documentTypes.filter(
      (dt) => dt.active && (dt.canSelfUpload || dt.savesToVault),
    );
    return fromCatalog.length > 0 ? fromCatalog : DEFAULT_VAULT_TABS;
  }, [documentTypes]);

  const [selectedCode, setSelectedCode] = useState<string>(DEFAULT_VAULT_TABS[0].code);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "uploaded" | "missing" | "expiring">(
    "all",
  );

  const activeDocType =
    docTabs.find((dt) => dt.code === selectedCode) ?? docTabs[0];

  const isResidency = activeDocType.code === "RESIDENCY";

  const rowsWithDoc = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentsList
      .map((student) => ({
        student,
        doc: resolveDocForStudent(student, activeDocType),
      }))
      .filter(({ student, doc }) => {
        if (!q) return true;
        return [
          student.universityId,
          student.university_id,
          student.arabicName,
          student.englishName,
          student.full_name,
          doc.number,
          doc.issuedBy,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [studentsList, activeDocType, search]);

  const counts = useMemo(
    () => ({
      all: rowsWithDoc.length,
      uploaded: rowsWithDoc.filter(({ doc }) => !!doc.fileRef).length,
      missing: rowsWithDoc.filter(({ doc }) => !doc.fileRef).length,
      expiring: activeDocType.hasExpiryDate
        ? rowsWithDoc.filter(({ doc }) => {
            const d = daysUntil(doc.expiresAt);
            return d !== null && d <= 30;
          }).length
        : 0,
    }),
    [rowsWithDoc, activeDocType.hasExpiryDate],
  );

  const visibleRows = useMemo(() => {
    if (statusFilter === "uploaded") return rowsWithDoc.filter(({ doc }) => !!doc.fileRef);
    if (statusFilter === "missing") return rowsWithDoc.filter(({ doc }) => !doc.fileRef);
    if (statusFilter === "expiring" && activeDocType.hasExpiryDate) {
      return rowsWithDoc.filter(({ doc }) => {
        const d = daysUntil(doc.expiresAt);
        return d !== null && d <= 30;
      });
    }
    return rowsWithDoc;
  }, [rowsWithDoc, statusFilter, activeDocType.hasExpiryDate]);

  // Calculate dynamic colSpan for empty state
  const colCount =
    3 + // Student Id + Student + File
    (activeDocType.hasNumber ? 1 : 0) +
    (isResidency ? 1 : 0) +
    (activeDocType.hasIssueDate ? 1 : 0) +
    (activeDocType.hasExpiryDate ? 1 : 0) +
    (activeDocType.hasIssuedBy ? 1 : 0);

  const exportCsv = () => {
    if (visibleRows.length === 0) {
      toast.error(ar ? "لا توجد بيانات للتصدير" : "No rows to export");
      return;
    }
    try {
      const escapeCsvCell = (raw: string | null | undefined) => {
        const str = String(raw ?? "");
        // Prevent Excel/Calc formula injection (including leading whitespace/control chars and semicolons)
        const safe = /^[\s\x00-\x1f]*[=+\-@]/.test(str) ? `'${str}` : str;
        return /[",;\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
      };

      const headers: string[] = [
        ar ? "الرقم الجامعي" : "Student ID",
        ar ? "الاسم بالعربي" : "Arabic Name",
        ar ? "الاسم بالإنجليزية" : "English Name",
      ];
      if (activeDocType.hasNumber) {
        headers.push(
          activeDocType.code === "PASSPORT"
            ? ar
              ? "رقم الجواز"
              : "Passport Number"
            : isResidency
              ? ar
                ? "رقم الهوية"
                : "Identity No."
              : ar
                ? "الرقم"
                : "Number",
        );
      }
      if (isResidency) headers.push(ar ? "نوع الهوية" : "Identity Type");
      if (activeDocType.hasIssueDate) headers.push(ar ? "تاريخ الإصدار" : "Issue Date");
      if (activeDocType.hasExpiryDate) headers.push(ar ? "تاريخ الانتهاء" : "Expiry Date");
      if (activeDocType.hasIssuedBy) headers.push(ar ? "جهة الإصدار" : "Issuing Office");
      headers.push(ar ? "رابط الملف" : "File URL");

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const toAbsoluteFileUrl = (ref: string) =>
        ref.startsWith("https://") || ref.startsWith("http://")
          ? ref
          : `${origin}${fileDownloadUrl(ref)}`;

      const lines = [
        headers.map(escapeCsvCell).join(","),
        ...visibleRows.map(({ student: s, doc }) => {
          const cols: string[] = [
            String(s.universityId || s.university_id || ""),
            String(s.arabicName || s.full_name || ""),
            String(s.englishName || ""),
          ];
          if (activeDocType.hasNumber) cols.push(doc.number ?? "");
          if (isResidency) {
            cols.push(
              doc.residencyType === "STUDENT_VISA"
                ? ar
                  ? "فيزا تعليمية"
                  : "Student Visa"
                : doc.residencyType === "IQOMAH"
                  ? ar
                    ? "إقامة"
                    : "Iqomah"
                  : "",
            );
          }
          if (activeDocType.hasIssueDate) {
            cols.push(doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : "");
          }
          if (activeDocType.hasExpiryDate) {
            cols.push(doc.expiresAt ? String(doc.expiresAt).slice(0, 10) : "");
          }
          if (activeDocType.hasIssuedBy) cols.push(doc.issuedBy ?? "");
          cols.push(doc.fileRefs.map(toAbsoluteFileUrl).join(" ; "));
          return cols.map(escapeCsvCell).join(",");
        }),
      ];

      // UTF-8 BOM ensures Arabic text displays properly in Microsoft Excel
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `uoh-dorm-${activeDocType.code.toLowerCase()}-${today}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      const typeLabel = ar
        ? activeDocType.nameAr || activeDocType.nameEn
        : activeDocType.nameEn;
      toast.success(
        ar
          ? `تم تحميل قائمة ${typeLabel} (${visibleRows.length})`
          : `Downloaded ${typeLabel} CSV (${visibleRows.length} rows)`,
      );
    } catch {
      toast.error(ar ? "فشل تصدير الملف" : "Failed to export CSV");
    }
  };

  return (
    <div className="space-y-4 print:hidden" data-testid="student-documents-directory">
      {/* Per-Document-Type Tabs (Passport | Iqomah | University Card | Bank IBAN | ...) */}
      <Tabs
        value={activeDocType.code}
        onValueChange={(code) => {
          setSelectedCode(code);
          setStatusFilter("all");
        }}
      >
        <TabsList className="bg-white border border-slate-200/80 h-auto p-1 gap-1 rounded-xl flex-wrap justify-start">
          {docTabs.map((dt) => (
            <TabsTrigger
              key={dt.code}
              value={dt.code}
              className="h-8 px-3 text-xs rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white"
              data-testid={`vault-tab-${dt.code.toLowerCase()}`}
            >
              {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Search + File/Expiry Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:w-64">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={
              ar ? "بحث بالرقم الجامعي، الاسم، الرقم..." : "Search ID, student name, number..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 h-9 bg-white rounded-lg border-slate-200 text-xs"
            data-testid="student-docs-search"
          />
        </div>

        <Tabs
          value={statusFilter}
          onValueChange={(v) =>
            setStatusFilter(v as "all" | "uploaded" | "missing" | "expiring")
          }
        >
          <TabsList className="bg-slate-100/90 h-9 p-1 gap-0.5 rounded-lg">
            <TabsTrigger value="all" className="gap-1.5 h-7 px-2.5 text-xs rounded-md">
              {t("all")}
              <span className="text-[10px] rounded-full bg-white px-1.5 py-0.5 tabular-nums font-semibold text-slate-600">
                {counts.all}
              </span>
            </TabsTrigger>
            <TabsTrigger value="uploaded" className="gap-1.5 h-7 px-2.5 text-xs rounded-md">
              {ar ? "مرفوع" : "Uploaded"}
              <span className="text-[10px] rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 tabular-nums font-semibold">
                {counts.uploaded}
              </span>
            </TabsTrigger>
            <TabsTrigger value="missing" className="gap-1.5 h-7 px-2.5 text-xs rounded-md">
              {ar ? "ناقص" : "Missing"}
              <span
                className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                  counts.missing ? "bg-red-100 text-red-700" : "bg-white text-slate-600"
                }`}
              >
                {counts.missing}
              </span>
            </TabsTrigger>
            {activeDocType.hasExpiryDate && (
              <TabsTrigger value="expiring" className="gap-1.5 h-7 px-2.5 text-xs rounded-md">
                {ar ? "ينتهي قريبًا" : "Expiring ≤30d"}
                <span
                  className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                    counts.expiring ? "bg-amber-100 text-amber-800" : "bg-white text-slate-600"
                  }`}
                >
                  {counts.expiring}
                </span>
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={visibleRows.length === 0}
          className="h-9 rounded-lg bg-white border-slate-200 text-xs font-medium gap-1.5 sm:ms-auto"
          data-testid="export-student-docs-csv"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{ar ? "تصدير القائمة CSV" : "Download CSV"}</span>
        </Button>
      </div>

      {/* Focused Single-Document-Type Table */}
      <Card className="rounded-xl border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-slate-600 text-xs">
              <tr>
                <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                  {ar ? "الرقم الجامعي" : "Student Id"}
                </th>
                <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                  {ar ? "الطالب" : t("student")}
                </th>
                {activeDocType.hasNumber && (
                  <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                    {activeDocType.code === "PASSPORT"
                      ? ar
                        ? "رقم الجواز"
                        : "Passport Number"
                      : isResidency
                        ? ar
                          ? "رقم الهوية"
                          : "Identity No."
                        : ar
                          ? "الرقم"
                          : "Number"}
                  </th>
                )}
                {isResidency && (
                  <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                    {ar ? "النوع" : "Type"}
                  </th>
                )}
                {activeDocType.hasIssueDate && (
                  <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                    {ar ? "تاريخ الإصدار" : "Issue Date"}
                  </th>
                )}
                {activeDocType.hasExpiryDate && (
                  <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                    {ar ? "تاريخ الانتهاء" : "Expiry Date"}
                  </th>
                )}
                {activeDocType.hasIssuedBy && (
                  <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                    {ar ? "جهة الإصدار" : "Issuing Office"}
                  </th>
                )}
                <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
                  {ar ? "الملف" : "File"}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={colCount}
                    className="px-4 py-14 text-center text-muted-foreground text-sm"
                  >
                    <FileText className="h-7 w-7 mx-auto mb-2 opacity-40" />
                    {t("no_data")}
                  </td>
                </tr>
              )}
              {visibleRows.map(({ student: s, doc }) => {
                const sid = s.id || s.user_id || "";
                const arabicName = s.arabicName || s.full_name || "—";
                const englishName = s.englishName || "";
                const univId = s.universityId || s.university_id || "—";
                const docLabel = ar
                  ? activeDocType.nameAr || activeDocType.nameEn
                  : activeDocType.nameEn;

                return (
                  <tr
                    key={sid}
                    className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors"
                  >
                    {/* Student Id */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-800 tabular-nums text-[13px]">
                      {univId}
                    </td>

                    {/* Student Name */}
                    <td className="px-4 py-3.5">
                      <div className="leading-snug">
                        <div className="font-medium text-slate-900 text-[13px]">{arabicName}</div>
                        {englishName && englishName !== arabicName && (
                          <div className="text-xs text-slate-500 mt-0.5">{englishName}</div>
                        )}
                      </div>
                    </td>

                    {/* Document Number */}
                    {activeDocType.hasNumber && (
                      <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700 tabular-nums">
                        {doc.number || "—"}
                      </td>
                    )}

                    {/* Residency Type Badge */}
                    {isResidency && (
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {doc.residencyType ? (
                          <Badge
                            variant="outline"
                            className={`text-[11px] rounded-md ${
                              doc.residencyType === "STUDENT_VISA"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-blue-200 bg-blue-50 text-blue-700"
                            }`}
                          >
                            {doc.residencyType === "STUDENT_VISA"
                              ? ar
                                ? "فيزا تعليمية"
                                : "Student Visa"
                              : ar
                                ? "إقامة"
                                : "Iqomah"}
                          </Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}

                    {/* Issue Date */}
                    {activeDocType.hasIssueDate && (
                      <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700 tabular-nums">
                        {doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : "—"}
                      </td>
                    )}

                    {/* Expiry Date */}
                    {activeDocType.hasExpiryDate && (
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ExpiryCell date={doc.expiresAt} ar={ar} />
                      </td>
                    )}

                    {/* Issuing Office */}
                    {activeDocType.hasIssuedBy && (
                      <td className="px-4 py-3.5 text-[13px] text-slate-700">
                        {doc.issuedBy || "—"}
                      </td>
                    )}

                    {/* File Preview (supports multiple delivered files for Visas/Letters/Tickets) */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {doc.fileRefs.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {doc.fileRefs.map((ref, idx) => (
                            <FileThumb
                              key={`${ref}-${idx}`}
                              fileId={ref}
                              label={
                                doc.fileRefs.length > 1 ? `${docLabel} #${idx + 1}` : docLabel
                              }
                              testid={`dir-${activeDocType.code.toLowerCase()}-${sid}-${idx}`}
                            />
                          ))}
                        </div>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-red-200 bg-red-50/70 text-red-600"
                        >
                          {ar ? "غير مرفوع" : "Missing"}
                        </Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
