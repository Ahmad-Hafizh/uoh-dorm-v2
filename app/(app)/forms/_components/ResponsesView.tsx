"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import axios from "axios";
import { toast } from "sonner";
import { api, API, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { hasChoices } from "@/lib/forms/fields";
import { DEFAULT_SYSTEM_SETTINGS, type SystemSettingData } from "@/lib/print-settings";
import type { AdminFormDto, NonResponderDto, SubmissionDto } from "../_lib/types";
import { CHART_COLORS } from "../_lib/constants";
import { ManualEntryDialog } from "./ManualEntryDialog";
import { NonRespondersTab } from "./NonRespondersTab";
import { FormReportPrint, type ReportFieldSummary } from "./FormReportPrint";
import { FileThumb } from "@/components/shared/FilePreview";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  FileSpreadsheet,
  ListFilter,
  Plus,
  Printer,
  Search,
  Trash2,
  UserX,
  X,
} from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const PAGE_SIZE = 15;
const emptySubscribe = () => () => {};
const getIsClient = () => true;
const getServerIsClient = () => false;

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA-u-ca-gregory",
  en: "en-US",
};

function truncateLabel(value: string, maxLen = 14) {
  if (!value) return "";
  return value.length > maxLen ? `${value.slice(0, maxLen - 1)}…` : value;
}

export function ResponsesView({ form }: { form: AdminFormDto }) {
  const { t, lang, dir } = useI18n();
  const isRtl = dir === "rtl";
  const { user, hasScope } = useAuth();
  const isAdmin = Boolean(user && user.role === "admin");
  const canManageForms = hasScope("forms:manage");
  const isClient = useSyncExternalStore(emptySubscribe, getIsClient, getServerIsClient);
  const [rows, setRows] = useState<SubmissionDto[]>([]);
  const [nonResponders, setNonResponders] = useState<NonResponderDto[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettingData>(DEFAULT_SYSTEM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [query, setQuery] = useState("");
  const [filterFieldId, setFilterFieldId] = useState<string>("ALL");
  const [filterOption, setFilterOption] = useState<string>("ALL");
  const [manualOpen, setManualOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<SubmissionDto | null>(null);
  const [resetting, setResetting] = useState(false);

  const filterKey = `${query}|${filterFieldId}|${filterOption}`;
  const [pagination, setPagination] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  });

  const triggerReload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const encodedId = encodeURIComponent(form.id);
    Promise.all([
      api.get<SubmissionDto[]>(`/forms/${encodedId}/responses`),
      api.get<NonResponderDto[]>(`/forms/${encodedId}/non-responders`).catch(() => ({
        data: [] as NonResponderDto[],
      })),
      api.get<SystemSettingData>("/settings/system").catch(() => ({ data: null })),
    ])
      .then(([{ data: responsesData }, { data: nonRespData }, { data: settingsData }]) => {
        if (!active) return;
        setRows(responsesData);
        setNonResponders(Array.isArray(nonRespData) ? nonRespData : []);
        if (settingsData && typeof settingsData === "object") {
          setSystemSettings((prev) => ({ ...prev, ...settingsData }));
        }
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [form.id, reloadTick]);

  const choiceFields = useMemo(
    () => form.fields.filter((f) => hasChoices(f.type) && (f.options?.length ?? 0) > 0),
    [form.fields],
  );

  const activeFilterField = useMemo(
    () => choiceFields.find((f) => f.id === filterFieldId) ?? null,
    [choiceFields, filterFieldId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return rows.filter((r) => {
      if (q) {
        const matchesQuery =
          r.universityId.toLocaleLowerCase().includes(q) ||
          r.studentName.toLocaleLowerCase().includes(q) ||
          (r.studentArabicName ?? "").toLocaleLowerCase().includes(q) ||
          (r.studentRoom ?? "").toLocaleLowerCase().includes(q) ||
          (r.studentPhone ?? "").toLocaleLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (filterFieldId !== "ALL" && filterOption !== "ALL") {
        const ans = r.answers?.[filterFieldId];
        if (Array.isArray(ans)) {
          if (!ans.includes(filterOption)) return false;
        } else if (String(ans ?? "") !== filterOption) {
          return false;
        }
      }

      return true;
    });
  }, [rows, query, filterFieldId, filterOption]);

  const activePopoverFilterCount = filterFieldId !== "ALL" && filterOption !== "ALL" ? 1 : 0;
  const hasActiveFilters = Boolean(query.trim() || activePopoverFilterCount > 0);

  const currentPage = pagination.key === filterKey ? pagination.page : 1;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filtered.length);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const setPage = (updater: number | ((prev: number) => number)) => {
    setPagination((prev) => {
      const base = prev.key === filterKey ? prev.page : 1;
      const next = typeof updater === "function" ? updater(base) : updater;
      return { key: filterKey, page: next };
    });
  };

  const summaries = useMemo(() => {
    return form.fields.map((f) => {
      if (!hasChoices(f.type)) {
        const entries = rows
          .map((r) => ({
            user: lang === "ar" && r.studentArabicName ? r.studentArabicName : r.studentName,
            uid: r.universityId,
            val: r.answers[f.id],
          }))
          .filter((e) => e.val !== undefined && e.val !== null && e.val !== "");
        return { field: f, isChoice: false as const, entries };
      }

      const counts: Record<string, number> = {};
      for (const opt of f.options ?? []) counts[opt] = 0;

      for (const r of rows) {
        const a = r.answers[f.id];
        if (Array.isArray(a)) {
          for (const item of a) counts[item] = (counts[item] || 0) + 1;
        } else if (typeof a === "string" && a) {
          counts[a] = (counts[a] || 0) + 1;
        }
      }

      const chartData = Object.entries(counts).map(([name, count]) => ({
        name,
        count,
        percent: rows.length > 0 ? Math.round((count / rows.length) * 100) : 0,
      }));

      return { field: f, isChoice: true as const, chartData };
    });
  }, [form.fields, rows, lang]);

  const reportSummaries: ReportFieldSummary[] = useMemo(
    () =>
      summaries.map((s) =>
        s.isChoice
          ? { field: s.field, isChoice: true, chartData: s.chartData }
          : { field: s.field, isChoice: false, totalAnswered: s.entries.length },
      ),
    [summaries],
  );

  const handleResetResponse = async () => {
    if (!resetTarget) return;
    setResetting(true);
    try {
      await api.delete(
        `/forms/${encodeURIComponent(form.id)}/responses/${encodeURIComponent(resetTarget.id)}`,
      );
      toast.success(t("response_reset_success"));
      setResetTarget(null);
      triggerReload();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setResetting(false);
    }
  };

  const locale = DATE_LOCALE[lang] ?? "en-US";
  const printedOn = useMemo(() => {
    if (!isClient) return "";
    return new Date().toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, [isClient, locale]);

  useEffect(() => {
    const styleEl = document.createElement("style");
    styleEl.id = "form-report-print-page-style";
    styleEl.textContent = "@page { size: A4 landscape; margin: 10mm 8mm; }";
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, []);

  const handlePrintReport = () => {
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const exportCsvUrl = `${API}/forms/${encodeURIComponent(form.id)}/export`;
  const exportXlsxUrl = `${API}/forms/${encodeURIComponent(form.id)}/export?format=xlsx&lang=${lang}`;
  const resetTargetName = resetTarget
    ? lang === "ar" && resetTarget.studentArabicName
      ? resetTarget.studentArabicName
      : resetTarget.studentName
    : "";

  const totalColumns = 6 + form.fields.length + (form.useLocation ? 1 : 0);
  const countBadgeLabel =
    form.maxResponses != null
      ? `${rows.length} / ${form.maxResponses} ${t("responses_count")}`
      : `${rows.length} ${t("responses_count")}`;

  return (
    <>
      <div id="form-report-print-root" className="hidden print:block">
        <FormReportPrint
          form={form}
          responses={filtered}
          nonRespondersCount={nonResponders.length}
          summaries={reportSummaries}
          systemSettings={systemSettings}
          staffName={user ? user.name : undefined}
          printedOn={printedOn}
          lang={lang}
          t={t}
        />
      </div>

      <div className="w-full space-y-5 print:hidden">
        <PageHeader
          backHref="/forms"
          backLabel={t("form_back_to_forms")}
          title={form.title}
          meta={<StatusBadge tone="success" label={countBadgeLabel} dot />}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="pillSecondary"
                    className="gap-1.5"
                    data-testid="form-export-menu-btn"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("form_export")}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-48">
                  <DropdownMenuItem
                    onClick={handlePrintReport}
                    className="gap-2 cursor-pointer type-action"
                    data-testid="print-form-report-btn"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span>{t("print_save_pdf")}</span>
                  </DropdownMenuItem>
                  {rows.length > 0 && (
                    <>
                      <DropdownMenuItem asChild className="cursor-pointer">
                        <a
                          href={exportXlsxUrl}
                          download
                          className="flex items-center gap-2 type-action text-emerald-700"
                          data-testid="export-form-xlsx-btn"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                          <span>{t("export_xlsx")}</span>
                        </a>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild className="cursor-pointer">
                        <a
                          href={exportCsvUrl}
                          download
                          className="flex items-center gap-2 type-action"
                        >
                          <Download className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          <span>{t("export_csv")}</span>
                        </a>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              {canManageForms && (
                <Button
                  type="button"
                  variant="pillPrimary"
                  onClick={() => setManualOpen(true)}
                  className="gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("form_manual_entry")}</span>
                </Button>
              )}
            </>
          }
        />

        {loadError ? (
          <ErrorState message={loadError} onRetry={triggerReload} retrying={loading} />
        ) : (
          <Tabs defaultValue="table" className="space-y-4">
            <TabsList variant="pill">
              <TabsTrigger value="table" className="gap-1.5">
                <ListFilter className="h-3.5 w-3.5" />
                <span>
                  {t("responses_table")} (
                  <span dir="ltr" className="tabular-nums">
                    {rows.length}
                  </span>
                  )
                </span>
              </TabsTrigger>
              {form.fields.length > 0 && (
                <TabsTrigger value="summary" className="gap-1.5">
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>{t("responses_summary")}</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="not_responded" className="gap-1.5" data-testid="tab-not-responded">
                <UserX className="h-3.5 w-3.5" />
                <span>
                  {t("not_responded")} (
                  <span dir="ltr" className="tabular-nums">
                    {nonResponders.length}
                  </span>
                  )
                </span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="table" className="space-y-4">
              {/* Unified v2.1 Workspace Card: Toolbar + Table + Pagination */}
              <div className="rounded-card border border-border bg-white shadow-card overflow-hidden">
                {/* Single-row Toolbar inside card */}
                <div className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-100 p-4 sm:px-5 sm:py-4">
                  <div className="relative flex-1 min-w-0 sm:max-w-sm">
                    <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("search_responses")}
                      className="w-full rounded-full border-transparent bg-slate-100/80 ps-9 pe-9 shadow-none focus-visible:border-slate-200 focus-visible:bg-white"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label={t("clear_filters")}
                        className="absolute end-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {choiceFields.length > 0 && (
                    <div className="shrink-0 sm:ms-auto">
                      <FilterPopover
                        activeCount={activePopoverFilterCount}
                        onReset={() => {
                          setFilterFieldId("ALL");
                          setFilterOption("ALL");
                        }}
                        testId="responses-filter-popover"
                      >
                        <div className="space-y-1.5">
                          <label className="type-label font-medium text-slate-600 block">
                            {t("filter_by_question")}
                          </label>
                          <Select
                            value={filterFieldId}
                            onValueChange={(val) => {
                              setFilterFieldId(val);
                              setFilterOption("ALL");
                            }}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder={t("filter_by_question")} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ALL">{t("all_questions")}</SelectItem>
                              {choiceFields.map((f) => (
                                <SelectItem key={f.id} value={f.id}>
                                  {f.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {activeFilterField && (
                          <div className="space-y-1.5">
                            <label className="type-label font-medium text-slate-600 block">
                              {t("filter_by_option")}
                            </label>
                            <Select value={filterOption} onValueChange={setFilterOption}>
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder={t("filter_by_option")} />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="ALL">{t("all_options")}</SelectItem>
                                {(activeFilterField.options ?? []).map((opt) => (
                                  <SelectItem key={opt} value={opt}>
                                    {opt}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </FilterPopover>
                    </div>
                  )}
                </div>

                {/* Responsive Table */}
                <div className="overflow-x-auto">
                  <Table className="min-w-[720px] tabular-nums">
                    <TableHeader>
                      <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                        <TableHead className="ps-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("university_id")}
                        </TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("full_name")}
                        </TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("room")}
                        </TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("phone")}
                        </TableHead>
                        {form.fields.map((f) => (
                          <TableHead
                            key={f.id}
                            className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                          >
                            {f.label}
                          </TableHead>
                        ))}
                        {form.useLocation && (
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {t("form_location_short")}
                          </TableHead>
                        )}
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("submitted_at")}
                        </TableHead>
                        <TableHead className="pe-5 text-end text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          {t("actions")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={totalColumns} className="p-5">
                            <div
                              className="space-y-2.5"
                              role="status"
                              aria-busy="true"
                              aria-label={t("loading")}
                            >
                              <Skeleton className="h-10 w-full rounded-xl" />
                              <Skeleton className="h-10 w-full rounded-xl" />
                              <Skeleton className="h-10 w-full rounded-xl" />
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : filtered.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={totalColumns} className="p-6">
                            <EmptyState
                              compact
                              icon={ClipboardList}
                              title={hasActiveFilters ? t("no_matching_responses") : t("no_data")}
                              action={
                                hasActiveFilters ? (
                                  <Button
                                    type="button"
                                    variant="pillSecondary"
                                    size="sm"
                                    onClick={() => {
                                      setQuery("");
                                      setFilterFieldId("ALL");
                                      setFilterOption("ALL");
                                    }}
                                  >
                                    {t("clear_filters")}
                                  </Button>
                                ) : undefined
                              }
                            />
                          </TableCell>
                        </TableRow>
                      ) : (
                        pageRows.map((r) => (
                          <TableRow key={r.id} className="hover:bg-slate-50/70">
                            <TableCell
                              dir="ltr"
                              className="ps-5 whitespace-nowrap font-mono text-[13px] font-semibold text-slate-900"
                            >
                              <div className="flex items-center gap-2">
                                <span>{r.universityId}</span>
                                {r.isManual && !form.useLocation && (
                                  <span title={r.addedBy ?? undefined}>
                                    <StatusBadge tone="info" label={t("form_manual_badge")} />
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <div className="text-[13px] font-semibold text-slate-900">
                                {lang === "ar" && r.studentArabicName
                                  ? r.studentArabicName
                                  : r.studentName}
                              </div>
                              {lang === "ar" && r.studentArabicName ? (
                                <div className="text-xs text-slate-500">{r.studentName}</div>
                              ) : r.studentArabicName ? (
                                <div className="text-[14px] font-medium text-slate-500">
                                  {r.studentArabicName}
                                </div>
                              ) : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-[13px] font-medium text-slate-700">
                              {r.studentRoom || "—"}
                            </TableCell>
                            <TableCell
                              dir="ltr"
                              className="whitespace-nowrap font-mono text-xs text-slate-600"
                            >
                              {r.studentPhone || "—"}
                            </TableCell>
                            {form.fields.map((f) => {
                              const raw = r.answers[f.id];
                              const strVal = typeof raw === "string" ? raw : "";
                              const display = Array.isArray(raw) ? raw.join(", ") : strVal || "—";
                              const isChoiceAns = hasChoices(f.type) && display !== "—";
                              return (
                                <TableCell
                                  key={f.id}
                                  className="max-w-[240px] truncate whitespace-nowrap text-slate-700"
                                  title={f.type === "file" ? undefined : display}
                                >
                                  {f.type === "file" && strVal ? (
                                    <FileThumb fileId={strVal} label={f.label} />
                                  ) : isChoiceAns ? (
                                    <StatusBadge tone="neutral" label={display} />
                                  ) : (
                                    display
                                  )}
                                </TableCell>
                              );
                            })}
                            {form.useLocation && (
                              <TableCell className="whitespace-nowrap">
                                {r.isManual ? (
                                  <span title={r.addedBy ?? undefined}>
                                    <StatusBadge tone="info" label={t("form_manual_badge")} />
                                  </span>
                                ) : r.latitude !== null && r.longitude !== null ? (
                                  <a
                                    href={`https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=19/${r.latitude}/${r.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    dir="ltr"
                                    className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100/70 transition-colors tabular-nums"
                                    title={`${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`}
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    <span>
                                      {r.accuracy !== null
                                        ? `±${Math.round(r.accuracy)}${t("form_meter_unit")}`
                                        : `${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)}`}
                                    </span>
                                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                  </a>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </TableCell>
                            )}
                            <TableCell
                              dir="ltr"
                              className="whitespace-nowrap text-xs text-slate-500 tabular-nums"
                            >
                              {new Date(r.submittedAt).toLocaleString(locale, {
                                month: "short",
                                day: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </TableCell>
                            <TableCell className="pe-5 whitespace-nowrap text-end">
                              {canManageForms && (() => {
                                const isSelfRow = Boolean(
                                  !isAdmin && user && r.studentId && r.studentId === user.id,
                                );
                                return (
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    shape="pill"
                                    disabled={isSelfRow}
                                    onClick={() => setResetTarget(r)}
                                    className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                                    aria-label={
                                      isSelfRow ? t("self_action_forbidden") : t("reset_response")
                                    }
                                    title={
                                      isSelfRow ? t("self_action_forbidden") : t("reset_response")
                                    }
                                    data-testid={`reset-response-${r.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                );
                              })()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination Footer */}
                {!loading && filtered.length > 0 && (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:px-5">
                    <span className="type-meta text-slate-500 tabular-nums">
                      {t("doc_showing_range")
                        .replace("{start}", String(startIdx))
                        .replace("{end}", String(endIdx))
                        .replace("{total}", String(filtered.length))}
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
                )}
              </div>
            </TabsContent>

            {form.fields.length > 0 && (
              <TabsContent value="summary" className="space-y-4">
                {rows.length === 0 ? (
                  <div className="rounded-card border border-border bg-white p-6 shadow-card">
                    <EmptyState icon={BarChart3} title={t("no_data")} />
                  </div>
                ) : (
                  summaries.map((s, idx) => (
                    <section
                      key={s.field.id}
                      className="space-y-4 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h2 className="type-body font-bold text-slate-900">
                          <span className="me-1.5 text-slate-400 tabular-nums">{idx + 1}.</span>
                          {s.field.label}
                        </h2>
                        <StatusBadge tone="neutral" label={t(`q_${s.field.type}`)} />
                      </div>

                      {s.isChoice ? (
                        <div className="space-y-5">
                          <div className="space-y-3">
                            {s.chartData.map((item, i) => (
                              <div key={item.name} className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                                  <span className="font-semibold text-slate-900">{item.name}</span>
                                  <span
                                    dir="ltr"
                                    className="shrink-0 font-semibold text-slate-500 tabular-nums"
                                  >
                                    {item.count} ({item.percent}%)
                                  </span>
                                </div>
                                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${item.percent}%`,
                                      backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="h-44 w-full min-w-0 border-t border-slate-100 pt-3" dir="ltr">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={s.chartData}
                                layout="vertical"
                                margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                              >
                                <XAxis
                                  type="number"
                                  allowDecimals={false}
                                  tick={{ fontSize: 11, fill: "#64748B" }}
                                />
                                <YAxis
                                  dataKey="name"
                                  type="category"
                                  width={96}
                                  tickFormatter={(v) => truncateLabel(String(v))}
                                  tick={{ fontSize: 11, fill: "#334155" }}
                                />
                                <Tooltip
                                  formatter={(value) => [
                                    `${value} ${t("responses_count")}`,
                                    t("form_total_label"),
                                  ]}
                                  contentStyle={{
                                    fontSize: 12,
                                    borderRadius: 12,
                                    borderColor: "#E2E8F0",
                                  }}
                                />
                                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                                  {s.chartData.map((_, i) => (
                                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      ) : (
                        <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
                          {s.entries.length === 0 ? (
                            <p className="text-xs text-slate-500">{t("no_data")}</p>
                          ) : (
                            s.entries.map((entry, i) => (
                              <div
                                key={i}
                                className="flex items-center justify-between gap-3 py-2 text-xs"
                              >
                                <span className="text-slate-500">
                                  {entry.user}{" "}
                                  <span dir="ltr" className="font-mono text-[11px] tabular-nums">
                                    ({entry.uid})
                                  </span>
                                </span>
                                <span className="text-end font-medium text-slate-900">
                                  {s.field.type === "file" && typeof entry.val === "string" ? (
                                    <FileThumb fileId={entry.val} label={s.field.label} />
                                  ) : Array.isArray(entry.val) ? (
                                    entry.val.join(", ")
                                  ) : (
                                    String(entry.val)
                                  )}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </section>
                  ))
                )}
              </TabsContent>
            )}

            <TabsContent value="not_responded">
              <NonRespondersTab form={form} nonResponders={nonResponders} loading={loading} />
            </TabsContent>
          </Tabs>
        )}

        <ManualEntryDialog
          open={manualOpen}
          onOpenChange={setManualOpen}
          formId={form.id}
          fields={form.fields}
          onAdded={triggerReload}
        />

        <ConfirmDialog
          open={Boolean(resetTarget)}
          onOpenChange={(isOpen) => !isOpen && setResetTarget(null)}
          title={t("reset_response_confirm_title")}
          description={t("reset_response_confirm_desc").replace("{name}", resetTargetName)}
          confirmLabel={t("confirm_reset_response")}
          cancelLabel={t("cancel")}
          loading={resetting}
          onConfirm={handleResetResponse}
        />
      </div>
    </>
  );
}
