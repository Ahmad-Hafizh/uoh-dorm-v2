"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Search,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FileThumb } from "@/components/shared/FilePreview";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentsPageState, VaultStatusFilter } from "../_lib/useDocumentsPage";
import { DocumentTypeItem, StudentProfile } from "../_lib/types";

const PAGE_SIZE = 20;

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

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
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

function ExpiryBadge({
  date,
  t,
  compact = false,
}: {
  date?: string | null;
  t: (key: string) => string;
  compact?: boolean;
}) {
  if (!date) return <span className="type-meta text-slate-400">—</span>;
  const days = daysUntil(date);
  const formatted = String(date).slice(0, 10);

  if (days !== null && days < 0) {
    if (compact) {
      return (
        <div className="flex flex-col items-start gap-1">
          <span dir="ltr" className="type-meta font-medium text-rose-600 tabular-nums">
            {formatted}
          </span>
          <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 type-badge font-semibold text-rose-700">
            {t("expired")}
          </span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 type-badge font-semibold text-rose-700 tabular-nums whitespace-nowrap">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span dir="ltr">{formatted}</span>
        <span>({t("expired")})</span>
      </span>
    );
  }

  if (days !== null && days <= 30) {
    if (compact) {
      return (
        <div className="flex flex-col items-start gap-1">
          <span dir="ltr" className="type-meta font-medium text-amber-700 tabular-nums">
            {formatted}
          </span>
          <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 type-badge font-semibold text-amber-700 tabular-nums">
            {t("doc_dir_days_short").replace("{days}", String(days))}
          </span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 type-badge font-semibold text-amber-700 tabular-nums whitespace-nowrap">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span dir="ltr">{formatted}</span>
        <span>({t("doc_dir_days_short").replace("{days}", String(days))})</span>
      </span>
    );
  }

  return (
    <span dir="ltr" className="inline-block type-meta font-medium text-slate-700 tabular-nums">
      {formatted}
    </span>
  );
}

/**
 * Admin / Staff Tab 2: Student Vault Directory (v2.1).
 * Clean underline document-type tabs, single-row Search + FilterPopover + compliance chips,
 * full-bleed responsive table (3 breathable columns on mobile, full columns on desktop),
 * and tap-row Vault Detail Bottom Sheet.
 */
export function StudentDocumentsDirectory({ state }: { state: DocumentsPageState }) {
  const {
    studentsList,
    documentTypes,
    lang,
    t,
    vaultStatusFilter,
    setVaultStatusFilter,
    registerVaultExporter,
  } = state;
  const ar = lang === "ar";

  const docTabs = useMemo<DocumentTypeItem[]>(() => {
    const fromCatalog = documentTypes.filter(
      (dt) => dt.active && (dt.canSelfUpload || dt.savesToVault),
    );
    return fromCatalog.length > 0 ? fromCatalog : DEFAULT_VAULT_TABS;
  }, [documentTypes]);

  const [selectedCode, setSelectedCode] = useState<string>(DEFAULT_VAULT_TABS[0].code);
  const [search, setSearch] = useState("");
  const vaultFilterKey = `${selectedCode}|${search}|${vaultStatusFilter}`;
  const [pageState, setPageState] = useState({ key: vaultFilterKey, page: 1 });
  const [detailRow, setDetailRow] = useState<{
    student: StudentProfile;
    doc: ResolvedStudentDoc;
  } | null>(null);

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
    if (vaultStatusFilter === "uploaded") return rowsWithDoc.filter(({ doc }) => !!doc.fileRef);
    if (vaultStatusFilter === "missing") return rowsWithDoc.filter(({ doc }) => !doc.fileRef);
    if (vaultStatusFilter === "expiring" && activeDocType.hasExpiryDate) {
      return rowsWithDoc.filter(({ doc }) => {
        const d = daysUntil(doc.expiresAt);
        return d !== null && d <= 30;
      });
    }
    return rowsWithDoc;
  }, [rowsWithDoc, vaultStatusFilter, activeDocType.hasExpiryDate]);

  const rawPage = pageState.key === vaultFilterKey ? pageState.page : 1;
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const safePage = Math.min(rawPage, totalPages);
  const setPage = (updater: (prev: number) => number) => {
    setPageState((prev) => {
      const current = prev.key === vaultFilterKey ? prev.page : 1;
      return { key: vaultFilterKey, page: updater(current) };
    });
  };
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visibleRows.slice(start, start + PAGE_SIZE);
  }, [visibleRows, safePage]);

  const exportCsv = useCallback(() => {
    if (visibleRows.length === 0) {
      toast.error(t("doc_dir_no_rows_export"));
      return;
    }
    try {
      const escapeCsvCell = (raw: string | null | undefined) => {
        const str = String(raw ?? "");
        const safe = /^(?:[\s\x00-\x1f]*[=+\-@]|[\t\r\n])/.test(str) ? `'${str}` : str;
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
  }, [visibleRows, activeDocType, numberColumnLabel, isResidency, ar, t]);

  useEffect(() => {
    registerVaultExporter(exportCsv);
    return () => registerVaultExporter(null);
  }, [exportCsv, registerVaultExporter]);

  const docLabel = ar ? activeDocType.nameAr || activeDocType.nameEn : activeDocType.nameEn;
  const activeFilterCount = vaultStatusFilter !== "all" ? 1 : 0;
  const startIdx = visibleRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, visibleRows.length);

  return (
    <div
      className="overflow-hidden rounded-card border border-border bg-white shadow-card print:hidden"
      data-testid="student-documents-directory"
    >
      {/* Clean Scrollable Underline Document-Type Sub-Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-slate-100 px-4 pt-2 sm:px-6">
        {docTabs.map((dt) => {
          const isActive = dt.code === activeDocType.code;
          return (
            <button
              key={dt.code}
              type="button"
              onClick={() => {
                setSelectedCode(dt.code);
                if (!dt.hasExpiryDate && vaultStatusFilter === "expiring") {
                  setVaultStatusFilter("all");
                }
              }}
              data-testid={`vault-tab-${dt.code.toLowerCase()}`}
              className={`relative shrink-0 px-3 py-2.5 type-action font-semibold transition-colors whitespace-nowrap ${
                isActive ? "text-primary" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>{ar ? dt.nameAr || dt.nameEn : dt.nameEn}</span>
              {isActive && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Single-Row Search + FilterPopover + Tappable Compliance Chips */}
      <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-6 sm:py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("doc_dir_search_placeholder")}
              data-testid="student-docs-search"
              className="h-10 sm:h-9 w-full rounded-full border border-transparent bg-slate-100/80 ps-9 pe-4 type-control text-slate-900 placeholder:text-slate-500 transition-colors focus:border-slate-200 focus:bg-white focus:outline-none"
            />
          </div>

          <FilterPopover
            activeCount={activeFilterCount}
            onReset={() => setVaultStatusFilter("all")}
            testId="vault-filter-popover"
          >
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600">{t("status")}</label>
              <Select
                value={vaultStatusFilter}
                onValueChange={(v) => setVaultStatusFilter(v as VaultStatusFilter)}
              >
                <SelectTrigger data-testid="vault-status-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t("all")} ({counts.all})
                  </SelectItem>
                  <SelectItem value="uploaded">
                    {t("doc_dir_uploaded")} ({counts.uploaded})
                  </SelectItem>
                  <SelectItem value="missing">
                    {t("doc_dir_missing")} ({counts.missing})
                  </SelectItem>
                  {activeDocType.hasExpiryDate && (
                    <SelectItem value="expiring">
                      {t("doc_dir_expiring_30d")} ({counts.expiring})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </FilterPopover>
        </div>

        {/* Tappable Inline Compliance Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setVaultStatusFilter(vaultStatusFilter === "uploaded" ? "all" : "uploaded")
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-badge font-semibold tabular-nums transition-colors ${
              vaultStatusFilter === "uploaded"
                ? "bg-emerald-600 text-white"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                vaultStatusFilter === "uploaded" ? "bg-white" : "bg-emerald-500"
              }`}
            />
            <span>
              {counts.uploaded} {t("doc_dir_uploaded")}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setVaultStatusFilter(vaultStatusFilter === "missing" ? "all" : "missing")
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-badge font-semibold tabular-nums transition-colors ${
              vaultStatusFilter === "missing"
                ? "bg-rose-600 text-white"
                : "bg-rose-50 text-rose-700 hover:bg-rose-100"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                vaultStatusFilter === "missing" ? "bg-white" : "bg-rose-500"
              }`}
            />
            <span>
              {counts.missing} {t("doc_dir_missing")}
            </span>
          </button>

          {activeDocType.hasExpiryDate && (
            <button
              type="button"
              onClick={() =>
                setVaultStatusFilter(vaultStatusFilter === "expiring" ? "all" : "expiring")
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-badge font-semibold tabular-nums transition-colors ${
                vaultStatusFilter === "expiring"
                  ? "bg-amber-600 text-white"
                  : "bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  vaultStatusFilter === "expiring" ? "bg-white" : "bg-amber-500"
                }`}
              />
              <span>
                {counts.expiring} {t("doc_dir_expiring_30d")}
              </span>
            </button>
          )}
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="px-4 pb-6 pt-2 sm:px-6">
          <EmptyState
            icon={FileText}
            title={t("no_data")}
            description={t("doc_empty_directory")}
          />
        </div>
      ) : (
        <>
          <div className="w-full max-w-full overflow-hidden sm:px-6">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-y sm:border-y-0 border-slate-100 bg-slate-50/90 text-slate-500">
                  <th className="hidden md:table-cell py-2.5 ps-4 pe-3 sm:rounded-s-xl font-semibold type-label whitespace-nowrap">
                    {t("doc_dir_student_id")}
                  </th>
                  <th className="py-2.5 ps-4 md:ps-3 pe-2 font-semibold type-label whitespace-nowrap">
                    {t("student")}
                  </th>
                  {activeDocType.hasNumber && (
                    <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                      {numberColumnLabel}
                    </th>
                  )}
                  {isResidency && (
                    <th className="hidden lg:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                      {t("doc_dir_type_col")}
                    </th>
                  )}
                  {activeDocType.hasIssueDate && (
                    <th className="hidden lg:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                      {t("doc_issue_date")}
                    </th>
                  )}
                  {activeDocType.hasExpiryDate && (
                    <th className="px-2 md:px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                      {t("doc_expiry_date")}
                    </th>
                  )}
                  {activeDocType.hasIssuedBy && (
                    <th className="hidden lg:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                      {t("issuing_office")}
                    </th>
                  )}
                  <th className="py-2.5 ps-2 pe-4 sm:rounded-e-xl text-end font-semibold type-label whitespace-nowrap">
                    {t("doc_dir_file_col")}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {pageRows.map(({ student: s, doc }) => {
                  const sid = s.id || s.user_id || "";
                  const primaryName = ar
                    ? s.arabicName || s.full_name || s.englishName || "—"
                    : s.englishName || s.arabicName || s.full_name || "—";
                  const secondaryName = ar ? s.englishName || "" : s.arabicName || "";
                  const univId = s.universityId || s.university_id || "—";

                  return (
                    <tr
                      key={sid}
                      onClick={() => setDetailRow({ student: s, doc })}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80"
                    >
                      {/* Desktop Col 1: Student ID */}
                      <td className="hidden md:table-cell py-3 ps-4 pe-3 align-middle whitespace-nowrap type-meta font-semibold text-slate-700">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {univId}
                        </span>
                      </td>

                      {/* Mobile Col 1 / Desktop Col 2: Student Name */}
                      <td className="w-full max-w-0 md:w-auto md:max-w-none py-3 ps-3.5 md:ps-3 pe-2 align-middle">
                        <div className="min-w-0 leading-snug">
                          <div className="truncate type-body font-semibold text-slate-900">
                            {primaryName}
                          </div>
                          <div
                            dir="ltr"
                            className="md:hidden mt-0.5 inline-block type-meta text-slate-500 tabular-nums"
                          >
                            {univId}
                          </div>
                          {secondaryName && secondaryName !== primaryName && (
                            <div className="hidden md:block truncate type-meta text-slate-500 mt-0.5">
                              {secondaryName}
                            </div>
                          )}
                        </div>
                      </td>

                      {activeDocType.hasNumber && (
                        <td className="hidden md:table-cell px-3 py-3 align-middle whitespace-nowrap type-meta font-medium text-slate-700">
                          <span dir="ltr" className="inline-block tabular-nums">
                            {doc.number || "—"}
                          </span>
                        </td>
                      )}

                      {isResidency && (
                        <td className="hidden lg:table-cell px-3 py-3 align-middle whitespace-nowrap">
                          {doc.residencyType ? (
                            <StatusBadge
                              status={
                                doc.residencyType === "STUDENT_VISA" ? "student_visa" : "iqomah"
                              }
                            />
                          ) : (
                            <span className="type-meta text-slate-400">—</span>
                          )}
                        </td>
                      )}

                      {activeDocType.hasIssueDate && (
                        <td className="hidden lg:table-cell px-3 py-3 align-middle whitespace-nowrap type-meta text-slate-600">
                          <span dir="ltr" className="inline-block tabular-nums">
                            {doc.issuedAt ? String(doc.issuedAt).slice(0, 10) : "—"}
                          </span>
                        </td>
                      )}

                      {activeDocType.hasExpiryDate && (
                        <td className="px-2 md:px-3 py-3 align-middle whitespace-nowrap">
                          <div className="md:hidden">
                            <ExpiryBadge date={doc.expiresAt} t={t} compact />
                          </div>
                          <div className="hidden md:block">
                            <ExpiryBadge date={doc.expiresAt} t={t} />
                          </div>
                        </td>
                      )}

                      {activeDocType.hasIssuedBy && (
                        <td className="hidden lg:table-cell px-3 py-3 align-middle type-meta text-slate-600">
                          {doc.issuedBy || "—"}
                        </td>
                      )}

                      <td
                        className="py-3 ps-2 pe-4 align-middle text-end whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {doc.fileRefs.length > 0 ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {doc.fileRefs.slice(0, 2).map((ref, idx) => (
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
                          <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 type-badge font-semibold text-rose-700">
                            {t("doc_dir_not_uploaded")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:px-6">
            <span className="type-meta text-slate-500 tabular-nums">
              {t("doc_showing_range")
                .replace("{start}", String(startIdx))
                .replace("{end}", String(endIdx))
                .replace("{total}", String(visibleRows.length))}
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label={t("previous")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5 rtl-flip" />
                </button>
                <span
                  dir="ltr"
                  className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-primary px-2.5 type-badge font-semibold text-white tabular-nums"
                >
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label={t("next")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5 rtl-flip" />
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Tap-Row Vault Record Detail Bottom Sheet / Dialog */}
      <Dialog open={!!detailRow} onOpenChange={(open) => !open && setDetailRow(null)}>
        <DialogContent size="md" data-testid="vault-record-detail-dialog">
          <DialogHeader>
            <DialogTitle className="type-section-title font-bold text-slate-900">
              {docLabel}
            </DialogTitle>
            <DialogDescription className="type-meta text-slate-500">
              {t("doc_vault_record_details")}
            </DialogDescription>
          </DialogHeader>

          {detailRow && (
            <div className="space-y-4 pt-1">
              <div className="rounded-2xl border border-border bg-slate-50/80 p-3.5">
                <div className="type-body font-semibold text-slate-900">
                  {detailRow.student.englishName ||
                    detailRow.student.arabicName ||
                    detailRow.student.full_name}
                </div>
                {detailRow.student.arabicName &&
                  detailRow.student.englishName &&
                  detailRow.student.arabicName !== detailRow.student.englishName && (
                    <div className="type-meta text-slate-500 mt-0.5">
                      {detailRow.student.arabicName}
                    </div>
                  )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 type-meta text-slate-600 tabular-nums">
                  <span dir="ltr">
                    {detailRow.student.universityId || detailRow.student.university_id || "—"}
                  </span>
                  {(detailRow.student.roomNumber || detailRow.student.room_number) && (
                    <span>
                      · {t("room")}{" "}
                      <span dir="ltr">
                        {detailRow.student.roomNumber || detailRow.student.room_number}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {activeDocType.hasNumber && (
                  <div className="rounded-xl border border-slate-100 bg-white p-3">
                    <div className="type-meta text-slate-500">{numberColumnLabel}</div>
                    <div dir="ltr" className="mt-1 type-body font-semibold text-slate-900 tabular-nums text-start">
                      {detailRow.doc.number || "—"}
                    </div>
                  </div>
                )}
                {activeDocType.hasIssueDate && (
                  <div className="rounded-xl border border-slate-100 bg-white p-3">
                    <div className="type-meta text-slate-500">{t("doc_issue_date")}</div>
                    <div dir="ltr" className="mt-1 type-body font-semibold text-slate-900 tabular-nums text-start">
                      {detailRow.doc.issuedAt ? String(detailRow.doc.issuedAt).slice(0, 10) : "—"}
                    </div>
                  </div>
                )}
                {activeDocType.hasExpiryDate && (
                  <div className="rounded-xl border border-slate-100 bg-white p-3">
                    <div className="type-meta text-slate-500">{t("doc_expiry_date")}</div>
                    <div className="mt-1">
                      <ExpiryBadge date={detailRow.doc.expiresAt} t={t} />
                    </div>
                  </div>
                )}
                {activeDocType.hasIssuedBy && (
                  <div className="rounded-xl border border-slate-100 bg-white p-3">
                    <div className="type-meta text-slate-500">{t("issuing_office")}</div>
                    <div className="mt-1 type-body font-semibold text-slate-900">
                      {detailRow.doc.issuedBy || "—"}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-slate-50/60 p-3.5">
                <span className="type-label font-semibold text-slate-700">
                  {t("doc_dir_file_col")}
                </span>
                {detailRow.doc.fileRefs.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {detailRow.doc.fileRefs.map((ref, idx) => (
                      <FileThumb
                        key={`${ref}-${idx}`}
                        fileId={ref}
                        label={
                          detailRow.doc.fileRefs.length > 1 ? `${docLabel} #${idx + 1}` : docLabel
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 type-badge font-semibold text-rose-700">
                    {t("doc_dir_not_uploaded")}
                  </span>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
