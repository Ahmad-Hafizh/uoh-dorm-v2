"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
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

  const wrap = (base: Omit<ResolvedStudentDoc, "fileRefs">): ResolvedStudentDoc => ({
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

function ExpiryCell({
  date,
  t,
}: {
  date?: string | null;
  t: (key: string) => string;
}) {
  if (!date) return <span className="text-slate-400">—</span>;
  const days = daysUntil(date);
  const formatted = String(date).slice(0, 10);
  if (days !== null && days < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 tabular-nums">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span dir="ltr">{formatted}</span>
        <span>({t("expired")})</span>
      </span>
    );
  }
  if (days !== null && days <= 30) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 tabular-nums">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span dir="ltr">{formatted}</span>
        <span>({t("doc_dir_days_short").replace("{days}", String(days))})</span>
      </span>
    );
  }
  return (
    <span dir="ltr" className="inline-block text-[13px] text-slate-700 tabular-nums">
      {formatted}
    </span>
  );
}

/**
 * Admin / Staff Tab 2: Student Documents by Document Type.
 * Each sub-tab represents a DocumentType (Passport, Iqomah, University Card, IBAN, custom types...)
 * and renders a clean, focused table on desktop + stacked cards on mobile.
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

  const activeDocType = docTabs.find((dt) => dt.code === selectedCode) ?? docTabs[0];
  const isResidency = activeDocType.code === "RESIDENCY";
  const numberColumnLabel =
    activeDocType.code === "PASSPORT"
      ? t("passport_number")
      : isResidency
        ? t("doc_dir_identity_no")
        : t("doc_number_label");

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

  const exportCsv = () => {
    if (visibleRows.length === 0) {
      toast.error(t("doc_dir_no_rows_export"));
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
        t("doc_dir_student_id"),
        t("doc_dir_arabic_name"),
        t("doc_dir_english_name"),
      ];
      if (activeDocType.hasNumber) headers.push(numberColumnLabel);
      if (isResidency) headers.push(t("doc_dir_identity_type"));
      if (activeDocType.hasIssueDate) headers.push(t("doc_issue_date"));
      if (activeDocType.hasExpiryDate) headers.push(t("doc_expiry_date"));
      if (activeDocType.hasIssuedBy) headers.push(t("issuing_office"));
      headers.push(t("doc_dir_file_url_col"));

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
                ? t("residency_student_visa")
                : doc.residencyType === "IQOMAH"
                  ? t("residency_iqomah")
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

      const typeLabel = ar ? activeDocType.nameAr || activeDocType.nameEn : activeDocType.nameEn;
      toast.success(
        t("doc_dir_csv_downloaded")
          .replace("{label}", typeLabel)
          .replace("{count}", String(visibleRows.length)),
      );
    } catch {
      toast.error(t("doc_dir_csv_failed"));
    }
  };

  const docLabel = ar ? activeDocType.nameAr || activeDocType.nameEn : activeDocType.nameEn;

  return (
    <div className="space-y-4 print:hidden" data-testid="student-documents-directory">
      {/* Per-Document-Type Pill Tabs */}
      <Tabs
        value={activeDocType.code}
        onValueChange={(code) => {
          setSelectedCode(code);
          setStatusFilter("all");
        }}
      >
        <TabsList variant="pill">
          {docTabs.map((dt) => (
            <TabsTrigger
              key={dt.code}
              value={dt.code}
              data-testid={`vault-tab-${dt.code.toLowerCase()}`}
            >
              {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Search + File/Expiry Filter Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={t("doc_dir_search_placeholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 rounded-full bg-white border-slate-200 shadow-control"
            data-testid="student-docs-search"
          />
        </div>

        <Tabs
          value={statusFilter}
          onValueChange={(v) =>
            setStatusFilter(v as "all" | "uploaded" | "missing" | "expiring")
          }
          className="max-w-full"
        >
          <TabsList variant="pill">
            <TabsTrigger value="all">
              <span>{t("all")}</span>
              <span className="text-[10px] rounded-full bg-slate-200/80 px-1.5 py-0.5 tabular-nums font-semibold text-slate-700">
                {counts.all}
              </span>
            </TabsTrigger>
            <TabsTrigger value="uploaded">
              <span>{t("doc_dir_uploaded")}</span>
              <span className="text-[10px] rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 tabular-nums font-semibold">
                {counts.uploaded}
              </span>
            </TabsTrigger>
            <TabsTrigger value="missing">
              <span>{t("doc_dir_missing")}</span>
              <span
                className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                  counts.missing ? "bg-rose-100 text-rose-700" : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {counts.missing}
              </span>
            </TabsTrigger>
            {activeDocType.hasExpiryDate && (
              <TabsTrigger value="expiring">
                <span>{t("doc_dir_expiring_30d")}</span>
                <span
                  className={`text-[10px] rounded-full px-1.5 py-0.5 tabular-nums font-semibold ${
                    counts.expiring
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-200/80 text-slate-700"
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
          variant="pillSecondary"
          onClick={exportCsv}
          disabled={visibleRows.length === 0}
          className="w-full sm:w-auto gap-1.5 sm:ms-auto"
          data-testid="export-student-docs-csv"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{t("doc_dir_export_csv")}</span>
        </Button>
      </div>

      {visibleRows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t("no_data")}
          description={t("doc_empty_directory")}
        />
      ) : (
        <>
          {/* Mobile Stacked Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {visibleRows.map(({ student: s, doc }) => {
              const sid = s.id || s.user_id || "";
              const arabicName = s.arabicName || s.full_name || "—";
              const englishName = s.englishName || "";
              const univId = s.universityId || s.university_id || "—";

              return (
                <Card key={sid} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {arabicName}
                      </div>
                      {englishName && englishName !== arabicName && (
                        <div className="text-xs text-slate-500 truncate">{englishName}</div>
                      )}
                      <div
                        dir="ltr"
                        className="mt-1 inline-block text-xs font-mono font-medium text-slate-600 tabular-nums"
                      >
                        {univId}
                      </div>
                    </div>
                    {isResidency && doc.residencyType && (
                      <StatusBadge
                        status={doc.residencyType === "STUDENT_VISA" ? "student_visa" : "iqomah"}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs border-t border-slate-100 pt-2.5">
                    {activeDocType.hasNumber && (
                      <div>
                        <span className="text-[11px] text-slate-500 block">
                          {numberColumnLabel}
                        </span>
                        <span
                          dir="ltr"
                          className="inline-block font-medium text-slate-800 tabular-nums mt-0.5"
                        >
                          {doc.number || "—"}
                        </span>
                      </div>
                    )}
                    {activeDocType.hasIssueDate && (
                      <div>
                        <span className="text-[11px] text-slate-500 block">
                          {t("doc_issue_date")}
                        </span>
                        <span
                          dir="ltr"
                          className="inline-block font-medium text-slate-800 tabular-nums mt-0.5"
                        >
                          {doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : "—"}
                        </span>
                      </div>
                    )}
                    {activeDocType.hasExpiryDate && (
                      <div>
                        <span className="text-[11px] text-slate-500 block">
                          {t("doc_expiry_date")}
                        </span>
                        <div className="mt-0.5">
                          <ExpiryCell date={doc.expiresAt} t={t} />
                        </div>
                      </div>
                    )}
                    {activeDocType.hasIssuedBy && (
                      <div>
                        <span className="text-[11px] text-slate-500 block">
                          {t("issuing_office")}
                        </span>
                        <span className="font-medium text-slate-800 mt-0.5 block">
                          {doc.issuedBy || "—"}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] font-medium text-slate-500">
                      {t("doc_dir_file_col")}
                    </span>
                    {doc.fileRefs.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {doc.fileRefs.map((ref, idx) => (
                          <FileThumb
                            key={`${ref}-${idx}`}
                            fileId={ref}
                            label={
                              doc.fileRefs.length > 1 ? `${docLabel} #${idx + 1}` : docLabel
                            }
                            testid={`dir-mobile-${activeDocType.code.toLowerCase()}-${sid}-${idx}`}
                          />
                        ))}
                      </div>
                    ) : (
                      <StatusBadge tone="destructive" label={t("doc_dir_not_uploaded")} />
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("doc_dir_student_id")}</TableHead>
                  <TableHead>{t("student")}</TableHead>
                  {activeDocType.hasNumber && <TableHead>{numberColumnLabel}</TableHead>}
                  {isResidency && <TableHead>{t("doc_dir_type_col")}</TableHead>}
                  {activeDocType.hasIssueDate && <TableHead>{t("doc_issue_date")}</TableHead>}
                  {activeDocType.hasExpiryDate && <TableHead>{t("doc_expiry_date")}</TableHead>}
                  {activeDocType.hasIssuedBy && <TableHead>{t("issuing_office")}</TableHead>}
                  <TableHead>{t("doc_dir_file_col")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleRows.map(({ student: s, doc }) => {
                  const sid = s.id || s.user_id || "";
                  const arabicName = s.arabicName || s.full_name || "—";
                  const englishName = s.englishName || "";
                  const univId = s.universityId || s.university_id || "—";

                  return (
                    <TableRow key={sid}>
                      <TableCell className="whitespace-nowrap font-medium text-slate-800 text-[13px]">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {univId}
                        </span>
                      </TableCell>

                      <TableCell>
                        <div className="leading-snug">
                          <div className="font-medium text-slate-900 text-[13px]">{arabicName}</div>
                          {englishName && englishName !== arabicName && (
                            <div className="text-xs text-slate-500 mt-0.5">{englishName}</div>
                          )}
                        </div>
                      </TableCell>

                      {activeDocType.hasNumber && (
                        <TableCell className="whitespace-nowrap text-[13px] text-slate-700">
                          <span dir="ltr" className="inline-block tabular-nums">
                            {doc.number || "—"}
                          </span>
                        </TableCell>
                      )}

                      {isResidency && (
                        <TableCell className="whitespace-nowrap">
                          {doc.residencyType ? (
                            <StatusBadge
                              status={
                                doc.residencyType === "STUDENT_VISA" ? "student_visa" : "iqomah"
                              }
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                      )}

                      {activeDocType.hasIssueDate && (
                        <TableCell className="whitespace-nowrap text-[13px] text-slate-700">
                          <span dir="ltr" className="inline-block tabular-nums">
                            {doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : "—"}
                          </span>
                        </TableCell>
                      )}

                      {activeDocType.hasExpiryDate && (
                        <TableCell className="whitespace-nowrap">
                          <ExpiryCell date={doc.expiresAt} t={t} />
                        </TableCell>
                      )}

                      {activeDocType.hasIssuedBy && (
                        <TableCell className="text-[13px] text-slate-700">
                          {doc.issuedBy || "—"}
                        </TableCell>
                      )}

                      <TableCell className="whitespace-nowrap">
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
                          <StatusBadge tone="destructive" label={t("doc_dir_not_uploaded")} />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
