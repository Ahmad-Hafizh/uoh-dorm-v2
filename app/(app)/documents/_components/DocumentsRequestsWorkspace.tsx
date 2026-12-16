"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Search,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import {
  SERVICE_CATEGORIES,
  formatDynamicDataSummary,
  getServiceMeta,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";
import { isStipendDisbursementRequest } from "../_lib/requestHelpers";
import { ALL_TYPES, STATUSES } from "../_lib/constants";
import { DocumentRequest } from "../_lib/types";
import { DocumentCategoryFilter, DocumentsPageState } from "../_lib/useDocumentsPage";
import { AttachmentPill } from "./AttachmentPill";
import { DocumentDynamicDetails } from "./DocumentDynamicDetails";

const PAGE_SIZE = 15;

function formatShortDate(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    month: "2-digit",
    day: "2-digit",
  });
}

function getRequestTypeLabel(
  r: DocumentRequest,
  lang: string,
  t: (k: string) => string,
): string {
  const dtLabel =
    lang === "ar" ? r.documentType?.nameAr || r.documentType?.nameEn : r.documentType?.nameEn;
  return dtLabel || t(r.request_type);
}

function getRequestDetailLine(
  r: DocumentRequest,
  t: (k: string) => string,
  lang: string,
): string {
  const dyn = r.dynamic_data;
  const canonical = toCatalogServiceCode(r.documentType?.code || r.request_type);

  if ((canonical === "RETURN_TICKET" || canonical === "ONE_WAY_TICKET") && dyn) {
    const dest =
      dyn.destination_airport_code ||
      (dyn.destination ? String(dyn.destination).split(" - ")[0] : "");
    if (dest) {
      const trip =
        canonical === "ONE_WAY_TICKET" || dyn.trip_type === "one_way"
          ? t("one_way")
          : t("round_trip");
      return `HAS → ${dest} · ${trip}`;
    }
  }

  if (dyn && typeof dyn === "object" && !Array.isArray(dyn)) {
    const summary = formatDynamicDataSummary(
      canonical,
      dyn as Record<string, unknown>,
      lang === "ar" ? "ar" : "en",
    );
    if (summary) return summary;
  }

  return r.notes?.trim() || "—";
}

interface NextStepConfig {
  labelKey: string;
  nextStatus: string | null;
  tone: "blue" | "sky" | "emerald" | "neutral";
}

function getNextStepConfig(status: string): NextStepConfig {
  switch (status.toLowerCase()) {
    case "pending":
      return { labelKey: "doc_action_start", nextStatus: "in_progress", tone: "blue" };
    case "in_progress":
      return { labelKey: "doc_action_approve", nextStatus: "approved", tone: "sky" };
    case "approved":
      return { labelKey: "doc_action_complete", nextStatus: "completed", tone: "emerald" };
    case "rejected":
    case "cancelled":
      return { labelKey: "doc_action_reopen", nextStatus: "pending", tone: "neutral" };
    default:
      return { labelKey: "doc_action_view", nextStatus: null, tone: "neutral" };
  }
}

const SPLIT_TONE_CLASSES: Record<NextStepConfig["tone"], { wrap: string; divider: string }> = {
  blue: {
    wrap: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100/80",
    divider: "bg-blue-200",
  },
  sky: {
    wrap: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100/80",
    divider: "bg-sky-200",
  },
  emerald: {
    wrap: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80",
    divider: "bg-emerald-200",
  },
  neutral: {
    wrap: "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    divider: "bg-slate-200",
  },
};

const STATUS_DOT_COLOR: Record<string, string> = {
  pending: "bg-blue-600",
  in_progress: "bg-amber-500",
  approved: "bg-sky-600",
  completed: "bg-emerald-600",
  rejected: "bg-rose-600",
};

function RequestSplitAction({
  r,
  state,
}: {
  r: DocumentRequest;
  state: DocumentsPageState;
}) {
  const { t, user, canProcessDocs, updatingDocId, quickUpdateStatus, setEdit, handlePrintDossier } =
    state;
  const currentUserId = user && typeof user === "object" ? user.id : null;
  const isAdmin = Boolean(user && typeof user === "object" && user.role === "admin");
  const isSelfRow = Boolean(!isAdmin && currentUserId && r.user_id === currentUserId);
  const canMutate = canProcessDocs && !isSelfRow;
  const cfg = getNextStepConfig(r.status);
  const tone = SPLIT_TONE_CLASSES[cfg.tone];
  const isBusy = updatingDocId === r.id;
  const currentStatus = r.status.toLowerCase();

  const statusOptions = [
    { value: "in_progress", label: t("in_progress") },
    { value: "approved", label: t("doc_action_approve") },
    { value: "completed", label: t("doc_action_mark_completed") },
    { value: "pending", label: t("doc_action_back_pending") },
    { value: "rejected", label: t("doc_action_reject_request"), destructive: true },
  ].filter((opt) => opt.value !== currentStatus);

  return (
    <div
      className={`inline-flex h-8 items-stretch overflow-hidden rounded-full border transition-colors ${tone.wrap}`}
      onClick={(e) => e.stopPropagation()}
      data-testid={`split-action-${r.id}`}
    >
      <button
        type="button"
        disabled={isBusy || (Boolean(cfg.nextStatus) && !canMutate)}
        title={isSelfRow ? t("self_action_forbidden") : undefined}
        onClick={() => {
          if (cfg.nextStatus && canMutate) {
            void quickUpdateStatus(r, cfg.nextStatus);
          } else {
            setEdit({ ...r });
          }
        }}
        data-testid={`quick-next-${r.id}`}
        className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 type-badge font-semibold whitespace-nowrap focus-visible:outline-none disabled:opacity-50"
      >
        {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
        <span>{cfg.nextStatus && !canMutate ? t("doc_action_view_details") : t(cfg.labelKey)}</span>
      </button>

      <span className={`my-1.5 w-px shrink-0 ${tone.divider}`} aria-hidden="true" />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={isBusy}
            aria-label={t("doc_set_status_heading")}
            data-testid={`status-menu-trigger-${r.id}`}
            className="inline-flex w-7 items-center justify-center transition-opacity hover:opacity-80 focus-visible:outline-none disabled:opacity-60"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 p-1.5">
          {canMutate && (
            <>
              <DropdownMenuLabel className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {t("doc_set_status_heading")}
              </DropdownMenuLabel>
              {statusOptions.map((opt) => {
                const isNext = opt.value === cfg.nextStatus;
                return (
                  <DropdownMenuItem
                    key={opt.value}
                    onSelect={() => void quickUpdateStatus(r, opt.value)}
                    className={`cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-xs font-medium ${
                      isNext ? "bg-sky-50/80 font-semibold text-slate-900" : ""
                    } ${opt.destructive ? "text-rose-600 focus:text-rose-700" : "text-slate-700"}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${STATUS_DOT_COLOR[opt.value] || "bg-slate-400"}`}
                    />
                    <span className="flex-1 truncate">{opt.label}</span>
                    {isNext && (
                      <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                        {t("doc_next_step_badge")}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            onSelect={() => setEdit({ ...r })}
            className="cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700"
          >
            <Eye className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("doc_action_view_details")}</span>
          </DropdownMenuItem>
          {isStipendDisbursementRequest(r) && (
            <DropdownMenuItem
              onSelect={() => state.openStipendQmsPrint(r)}
              className="cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-emerald-800"
              data-testid={`split-print-qms-${r.id}`}
            >
              <FileText className="h-3.5 w-3.5 text-emerald-700" />
              <span>{t("qms_print_btn")}</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => handlePrintDossier(r)}
            className="cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700"
          >
            <Printer className="h-3.5 w-3.5 text-slate-500" />
            <span>
              {isStipendDisbursementRequest(r)
                ? t("doc_action_print_standard_dossier")
                : t("doc_action_print_dossier")}
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function DocumentsRequestsWorkspace({ state }: { state: DocumentsPageState }) {
  const {
    isStaff,
    t,
    lang,
    filteredRows,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    categoryFilter,
    setCategoryFilter,
    filterType,
    setFilterType,
    documentTypes,
    requestScope,
    setRequestScope,
    activeRequestsTotal,
    rows,
    kpiFilter,
    setKpiFilter,
    resetRequestFilters,
    getStudentForDoc,
    setEdit,
    handlePrintDossier,
    openStipendQmsPrint,
    setOpenNew,
    setDocToEdit,
    setDocToCancel,
  } = state;

  const [previewDoc, setPreviewDoc] = useState<DocumentRequest | null>(null);

  const serviceFilterOptions = useMemo(() => {
    const requestable = documentTypes
      .filter((dt) => dt.canRequest)
      .sort(
        (a, b) =>
          (a.sortOrder ?? 100) - (b.sortOrder ?? 100) ||
          a.nameEn.localeCompare(b.nameEn),
      );

    if (requestable.length > 0) {
      return requestable
        .filter((dt) => {
          if (categoryFilter === "all") return true;
          const cat = (
            dt.category ||
            getServiceMeta(dt.code)?.category ||
            "GENERAL"
          ).toUpperCase();
          return cat === categoryFilter;
        })
        .map((dt) => ({
          value: dt.id,
          label: lang === "ar" ? dt.nameAr || dt.nameEn : dt.nameEn,
        }));
    }

    return ALL_TYPES.filter((code) => {
      if (categoryFilter === "all") return true;
      const cat = (getServiceMeta(code)?.category || "GENERAL").toUpperCase();
      return cat === categoryFilter;
    }).map((code) => ({
      value: code,
      label: t(code),
    }));
  }, [documentTypes, categoryFilter, lang, t]);

  const filterKey = `${searchQuery}|${filterStatus}|${categoryFilter}|${filterType}|${kpiFilter}|${requestScope}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const rawPage = pageState.key === filterKey ? pageState.page : 1;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(rawPage, totalPages);

  const setPage = (updater: (prev: number) => number) => {
    setPageState((prev) => {
      const current = prev.key === filterKey ? prev.page : 1;
      return { key: filterKey, page: updater(current) };
    });
  };

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const activeFilterCount =
    (filterStatus !== "ALL" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (filterType !== "all" && filterType !== "ALL" ? 1 : 0) +
    (kpiFilter === "OPEN" ? 1 : 0);

  const startIdx = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filteredRows.length);

  return (
    <div
      className="overflow-hidden rounded-card border border-border bg-white shadow-card print:hidden"
      data-testid="documents-requests-workspace"
    >
      {/* Unified Toolbar (Staff: Search + Active/All queue toggle + single FilterPopover) */}
      {isStaff && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="relative flex-1 min-w-[10rem] sm:max-w-sm">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("search_documents_placeholder")}
              data-testid="search-documents-input"
              className="h-10 sm:h-9 w-full rounded-full border border-transparent bg-slate-100/80 ps-9 pe-4 type-control text-slate-900 placeholder:text-slate-500 transition-colors focus:border-slate-200 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            className="inline-flex h-10 sm:h-9 shrink-0 items-center rounded-full bg-slate-100 p-[3px]"
            role="group"
            aria-label={t("status")}
            data-testid="requests-scope-toggle"
          >
            <button
              type="button"
              onClick={() => {
                setRequestScope("active");
                if (["completed", "rejected", "cancelled"].includes(filterStatus.toLowerCase())) {
                  setFilterStatus("ALL");
                }
                if (kpiFilter === "COMPLETED") setKpiFilter("NONE");
              }}
              data-testid="scope-active-btn"
              className={`inline-flex h-full items-center gap-1.5 rounded-full px-3 type-action transition-all ${
                requestScope === "active"
                  ? "bg-white font-semibold text-slate-900 shadow-control"
                  : "font-medium text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>{t("doc_scope_active")}</span>
              <span className="tabular-nums text-[11px] opacity-75">{activeRequestsTotal}</span>
            </button>
            <button
              type="button"
              onClick={() => setRequestScope("all")}
              data-testid="scope-all-btn"
              className={`inline-flex h-full items-center gap-1.5 rounded-full px-3 type-action transition-all ${
                requestScope === "all"
                  ? "bg-white font-semibold text-slate-900 shadow-control"
                  : "font-medium text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>{t("doc_scope_all")}</span>
              <span className="tabular-nums text-[11px] opacity-75">{rows.length}</span>
            </button>
          </div>

          <FilterPopover
            activeCount={activeFilterCount}
            onReset={resetRequestFilters}
            testId="documents-filter-popover"
          >
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600">
                {t("filter_by_status")}
              </label>
              <Select
                value={filterStatus}
                onValueChange={(v) => {
                  setFilterStatus(v);
                  if (["completed", "rejected", "cancelled"].includes(v.toLowerCase())) {
                    setRequestScope("all");
                  }
                  if (kpiFilter === "OPEN" || kpiFilter === "COMPLETED") setKpiFilter("NONE");
                }}
              >
                <SelectTrigger data-testid="filter-status-select">
                  <SelectValue placeholder={t("all_statuses")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600">
                {t("doc_filter_category")}
              </label>
              <Select
                value={categoryFilter}
                onValueChange={(v) => setCategoryFilter(v as DocumentCategoryFilter)}
              >
                <SelectTrigger data-testid="filter-category-select">
                  <SelectValue placeholder={t("doc_category_all")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("doc_category_all")}</SelectItem>
                  {SERVICE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.key} value={cat.key}>
                      {t(cat.i18nKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600">
                {t("doc_filter_service")}
              </label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger data-testid="filter-type-select">
                  <SelectValue placeholder={t("all_types")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("all_types")}</SelectItem>
                  {serviceFilterOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </FilterPopover>
        </div>
      )}

      {/* Body: Empty or Full-Bleed Responsive Table */}
      {filteredRows.length === 0 ? (
        <div className="px-4 pb-6 pt-2 sm:px-6">
          <EmptyState
            icon={FileText}
            title={t("no_data")}
            description={isStaff ? t("doc_empty_requests_admin") : t("doc_empty_requests_student")}
            action={
              !isStaff ? (
                <Button
                  variant="pillPrimary"
                  onClick={() => setOpenNew(true)}
                  className="gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("new_document_request")}</span>
                </Button>
              ) : activeFilterCount > 0 || searchQuery ? (
                <Button variant="pillSecondary" onClick={resetRequestFilters}>
                  {t("clear_filters")}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="w-full max-w-full overflow-hidden sm:px-6">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-y sm:border-y-0 border-slate-100 bg-slate-50/90 text-slate-500">
                  {isStaff ? (
                    <>
                      {/* Mobile Col 1 / Desktop Col 1 (Student) */}
                      <th className="py-2.5 ps-4 pe-2 sm:rounded-s-xl sm:ps-4 font-semibold type-label whitespace-nowrap">
                        <span className="md:hidden">{t("doc_col_student_request")}</span>
                        <span className="hidden md:inline">{t("student")}</span>
                      </th>
                      <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("room")}
                      </th>
                      <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("request_type")}
                      </th>
                      <th className="hidden lg:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_col_details")}
                      </th>
                      <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_col_files")}
                      </th>
                      <th className="px-2 md:px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("status")}
                      </th>
                      <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("date")}
                      </th>
                      <th className="py-2.5 ps-2 pe-4 sm:rounded-e-xl sm:pe-4 text-end font-semibold type-label whitespace-nowrap">
                        {t("actions")}
                      </th>
                    </>
                  ) : (
                    <>
                      <th className="py-2.5 ps-4 pe-2 sm:rounded-s-xl sm:ps-4 font-semibold type-label whitespace-nowrap">
                        {t("request_type")}
                      </th>
                      <th className="hidden md:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_col_details")}
                      </th>
                      <th className="px-2 md:px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("status")}
                      </th>
                      <th className="hidden sm:table-cell px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("date")}
                      </th>
                      <th className="py-2.5 ps-2 pe-4 sm:rounded-e-xl sm:pe-4 text-end font-semibold type-label whitespace-nowrap">
                        {t("actions")}
                      </th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {pageRows.map((r) => {
                  const student = getStudentForDoc(r);
                  const snap = r.studentSnapshot;
                  const room = student?.roomNumber || student?.room_number || "—";
                  const univId =
                    snap?.universityId || student?.universityId || student?.university_id || "";
                  const studentName =
                    (lang === "ar"
                      ? snap?.nameAr || snap?.nameEn || student?.arabicName || student?.englishName
                      : snap?.nameEn || snap?.nameAr || student?.englishName || student?.arabicName) ||
                    student?.full_name ||
                    r.user_name;
                  const typeLabel = getRequestTypeLabel(r, lang, t);
                  const detailLine = getRequestDetailLine(r, t, lang);
                  const shortDate = formatShortDate(r.created_at, lang);
                  const attachmentCount = r.attachment_file_ids?.length || 0;
                  const hasPdfReady =
                    r.status.toLowerCase() === "completed" && Boolean(r.result_file_id);

                  if (!isStaff) {
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setPreviewDoc(r)}
                        data-testid={`doc-row-${r.id}`}
                        className="cursor-pointer transition-colors hover:bg-slate-50/70"
                      >
                        <td className="w-full max-w-0 md:w-auto md:max-w-none py-3.5 ps-3.5 sm:ps-4 pe-2 align-middle">
                          <div className="type-body font-semibold text-slate-900">
                            {typeLabel}
                          </div>
                          <div className="mt-0.5 type-meta text-slate-500 line-clamp-1 md:hidden">
                            {detailLine !== "—" ? `${detailLine} · ${shortDate}` : shortDate}
                          </div>
                          {r.admin_note && (
                            <div className="mt-1 type-meta text-slate-600 line-clamp-1">
                              <span className="font-semibold">{t("admin_note")}:</span>{" "}
                              {r.admin_note}
                            </div>
                          )}
                        </td>
                        <td className="hidden md:table-cell px-3 py-3.5 align-middle type-meta text-slate-600 max-w-[240px] truncate">
                          {detailLine}
                        </td>
                        <td className="px-2 md:px-3 py-3.5 align-middle whitespace-nowrap">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="hidden sm:table-cell px-3 py-3.5 align-middle type-meta text-slate-500 whitespace-nowrap tabular-nums">
                          {shortDate}
                        </td>
                        <td
                          className="py-3.5 ps-2 pe-4 align-middle text-end whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isStipendDisbursementRequest(r) && (
                              <Button
                                type="button"
                                variant="pillSecondary"
                                size="icon"
                                onClick={() => openStipendQmsPrint(r)}
                                title={t("qms_print_btn")}
                                aria-label={t("qms_print_btn")}
                                data-testid={`student-print-qms-btn-${r.id}`}
                                className="h-8 w-8 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {hasPdfReady && (
                              <Button
                                variant="pillSecondary"
                                size="sm"
                                asChild
                                className="h-8 gap-1 border-emerald-200 bg-emerald-50 px-3 text-emerald-700 hover:bg-emerald-100"
                                data-testid={`download-result-btn-${r.id}`}
                              >
                                <a
                                  href={fileDownloadUrl(r.result_file_id!)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  onClick={() => toast.success(t("doc_downloading_document"))}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>{t("doc_pdf_ready")}</span>
                                </a>
                              </Button>
                            )}
                            {r.status.toLowerCase() === "pending" ? (
                              <>
                                <Button
                                  type="button"
                                  variant="pillSecondary"
                                  size="icon"
                                  onClick={() => setDocToEdit(r)}
                                  title={t("edit_request")}
                                  aria-label={t("edit_request")}
                                  data-testid={`edit-doc-btn-${r.id}`}
                                  className="h-8 w-8 text-slate-600 hover:text-primary"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="pillSecondary"
                                  size="icon"
                                  onClick={() => setDocToCancel(r)}
                                  title={t("cancel_request")}
                                  aria-label={t("cancel_request")}
                                  data-testid={`cancel-doc-btn-${r.id}`}
                                  className="h-8 w-8 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="pillSecondary"
                                size="icon"
                                onClick={() => setPreviewDoc(r)}
                                title={t("doc_action_view_details")}
                                aria-label={t("doc_action_view_details")}
                                className="h-8 w-8 text-slate-600 hover:text-primary"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={r.id}
                      onClick={() => setEdit({ ...r })}
                      data-testid={`doc-row-${r.id}`}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80"
                    >
                      {/* Col 1: Mobile (Student · Room / Type · Date) | Desktop (Student / Univ ID) */}
                      <td className="w-full max-w-0 md:w-auto md:max-w-none py-3 ps-3.5 sm:ps-4 pe-2 align-middle">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate type-body font-semibold text-slate-900">
                              {studentName}
                            </span>
                            {room !== "—" && (
                              <span
                                dir="ltr"
                                className="md:hidden shrink-0 type-meta font-medium text-slate-500 tabular-nums"
                              >
                                · {room}
                              </span>
                            )}
                          </div>
                          {/* Mobile subtitle: Request Type · Short Date */}
                          <div className="mt-0.5 truncate type-meta text-slate-500 md:hidden">
                            {typeLabel} · <span className="tabular-nums">{shortDate}</span>
                          </div>
                          {/* Desktop subtitle: University ID */}
                          {univId && (
                            <div
                              dir="ltr"
                              className="hidden md:inline-block mt-0.5 type-meta text-slate-500 tabular-nums"
                            >
                              {univId}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Desktop Col 2: Room */}
                      <td className="hidden md:table-cell px-3 py-3 align-middle type-meta font-medium text-slate-600 whitespace-nowrap tabular-nums">
                        <span dir="ltr" className="inline-block">
                          {room}
                        </span>
                      </td>

                      {/* Desktop Col 3: Request Type */}
                      <td className="hidden md:table-cell px-3 py-3 align-middle type-body font-semibold text-slate-900 whitespace-nowrap">
                        {typeLabel}
                      </td>

                      {/* Desktop Col 4: Details */}
                      <td className="hidden lg:table-cell px-3 py-3 align-middle type-meta text-slate-600 max-w-[200px] truncate">
                        {detailLine}
                      </td>

                      {/* Desktop Col 5: Files */}
                      <td className="hidden md:table-cell px-3 py-3 align-middle whitespace-nowrap">
                        {hasPdfReady ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 type-badge font-semibold text-emerald-700">
                            {t("doc_pdf_ready")}
                          </span>
                        ) : attachmentCount > 0 ? (
                          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 type-badge font-medium text-slate-600 tabular-nums">
                            {attachmentCount === 1
                              ? t("doc_file_single")
                              : t("doc_files_count").replace("{count}", String(attachmentCount))}
                          </span>
                        ) : (
                          <span className="type-meta text-slate-400">—</span>
                        )}
                      </td>

                      {/* Col 6 (Visible Mobile + Desktop): Status */}
                      <td className="px-2 md:px-3 py-3 align-middle whitespace-nowrap">
                        <StatusBadge status={r.status} />
                      </td>

                      {/* Desktop Col 7: Date */}
                      <td className="hidden md:table-cell px-3 py-3 align-middle type-meta text-slate-500 whitespace-nowrap tabular-nums">
                        {shortDate}
                      </td>

                      {/* Col 8 (Visible Mobile + Desktop): Next-Step Split Action Button (+ Print icon on desktop) */}
                      <td className="py-3 ps-2 pe-4 align-middle text-end whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isStipendDisbursementRequest(r)) {
                                openStipendQmsPrint(r);
                              } else {
                                handlePrintDossier(r);
                              }
                            }}
                            title={
                              isStipendDisbursementRequest(r)
                                ? t("qms_print_btn")
                                : t("print_report")
                            }
                            aria-label={
                              isStipendDisbursementRequest(r)
                                ? t("qms_print_btn")
                                : t("print_report")
                            }
                            data-testid={`print-doc-${r.id}`}
                            className={`hidden md:inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                              isStipendDisbursementRequest(r)
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            }`}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <RequestSplitAction r={r} state={state} />
                        </div>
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
                .replace("{total}", String(filteredRows.length))}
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

      {/* Student Request Read-Only Detail Preview Dialog */}
      {!isStaff && (
        <Dialog open={!!previewDoc} onOpenChange={(o) => !o && setPreviewDoc(null)}>
          <DialogContent size="lg" data-testid="student-request-preview-dialog">
            {previewDoc && (
              <>
                <DialogHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="type-section-title font-bold text-slate-900">
                      {getRequestTypeLabel(previewDoc, lang, t)}
                    </DialogTitle>
                    <StatusBadge status={previewDoc.status} />
                  </div>
                  <DialogDescription className="type-meta text-slate-500">
                    {formatShortDate(previewDoc.created_at, lang)}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <DocumentDynamicDetails
                    doc={previewDoc}
                    student={getStudentForDoc(previewDoc)}
                    variant="modal"
                  />

                  {previewDoc.notes && (
                    <div className="rounded-2xl border border-border bg-slate-50/70 p-3.5 space-y-1">
                      <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                        {t("notes")}
                      </div>
                      <p className="type-body text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {previewDoc.notes}
                      </p>
                    </div>
                  )}

                  {previewDoc.admin_note && (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-1">
                      <div className="type-meta font-semibold uppercase tracking-wide text-blue-700">
                        {t("admin_note")}
                      </div>
                      <p className="type-body text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {previewDoc.admin_note}
                      </p>
                    </div>
                  )}

                  {previewDoc.attachment_file_ids?.length > 0 && (
                    <div className="space-y-2">
                      <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                        {t("doc_submitted_attachments")}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {previewDoc.attachment_file_ids.map((fid) => (
                          <AttachmentPill key={fid} fileId={fid} />
                        ))}
                      </div>
                    </div>
                  )}

                  {isStipendDisbursementRequest(previewDoc) && (
                    <Button
                      type="button"
                      variant="pillSecondary"
                      onClick={() => openStipendQmsPrint(previewDoc)}
                      className="w-full gap-1.5 border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100"
                      data-testid="student-preview-print-qms-btn"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>{t("qms_print_btn")}</span>
                    </Button>
                  )}

                  {previewDoc.status.toLowerCase() === "completed" &&
                    previewDoc.result_file_id && (
                      <Button
                        variant="pillPrimary"
                        asChild
                        className="w-full gap-1.5"
                      >
                        <a
                          href={fileDownloadUrl(previewDoc.result_file_id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{t("doc_pdf_ready")}</span>
                        </a>
                      </Button>
                    )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
