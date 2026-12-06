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
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

const emptySubscribe = () => () => {};
const getIsClient = () => true;
const getServerIsClient = () => false;

function truncateLabel(value: string, maxLen = 14) {
  if (!value) return "";
  return value.length > maxLen ? `${value.slice(0, maxLen - 1)}…` : value;
}

export function ResponsesView({ form }: { form: AdminFormDto }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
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

  const hasActiveFilters = Boolean(
    query.trim() || (filterFieldId !== "ALL" && filterOption !== "ALL"),
  );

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

  const printedOn = useMemo(() => {
    if (!isClient) return "";
    return new Date().toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, [isClient, lang]);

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

  const totalColumns = 7 + form.fields.length + (form.useLocation ? 2 : 0);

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

      <div className="mx-auto max-w-[1400px] space-y-5 print:hidden">
        <PageHeader
          backHref="/forms"
          backLabel={t("form_back_to_forms")}
          title={form.title}
          subtitle={
            <span className="tabular-nums">
              <span dir="ltr">{rows.length}</span> {t("responses_count")}
            </span>
          }
          actions={
            <>
              <Button type="button" variant="pillPrimary" onClick={() => setManualOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>{t("form_manual_entry")}</span>
              </Button>
              <Button
                type="button"
                variant="pillSecondary"
                onClick={handlePrintReport}
                data-testid="print-form-report-btn"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{t("print_save_pdf")}</span>
              </Button>
              {rows.length > 0 && (
                <>
                  <Button
                    asChild
                    variant="pillSecondary"
                    className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                    data-testid="export-form-xlsx-btn"
                  >
                    <a href={exportXlsxUrl} download>
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>{t("export_xlsx")}</span>
                    </a>
                  </Button>
                  <Button asChild variant="pillSecondary">
                    <a href={exportCsvUrl} download>
                      <Download className="h-3.5 w-3.5" />
                      <span>{t("export_csv")}</span>
                    </a>
                  </Button>
                </>
              )}
            </>
          }
        />

        {loadError ? (
          <ErrorState message={loadError} onRetry={triggerReload} retrying={loading} />
        ) : (
          <Tabs defaultValue="table" className="space-y-4">
            <TabsList variant="pill">
              <TabsTrigger value="table">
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
                <TabsTrigger value="summary">
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>{t("responses_summary")}</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="not_responded" data-testid="tab-not-responded">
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
              {/* Search & Question/Option Filter Toolbar */}
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative w-full sm:w-64 sm:flex-1 sm:max-w-md">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("search_responses")}
                    className="rounded-full border-slate-200 bg-white ps-9 shadow-control"
                  />
                </div>

                {choiceFields.length > 0 && (
                  <>
                    <Select
                      value={filterFieldId}
                      onValueChange={(val) => {
                        setFilterFieldId(val);
                        setFilterOption("ALL");
                      }}
                    >
                      <SelectTrigger className="w-full rounded-full border-slate-200 bg-white shadow-control sm:w-[180px]">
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

                    {activeFilterField && (
                      <Select value={filterOption} onValueChange={setFilterOption}>
                        <SelectTrigger className="w-full rounded-full border-slate-200 bg-white shadow-control sm:w-[180px]">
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
                    )}
                  </>
                )}

                {hasActiveFilters && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      shape="pill"
                      onClick={() => {
                        setQuery("");
                        setFilterFieldId("ALL");
                        setFilterOption("ALL");
                      }}
                      className="gap-1 text-xs text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t("clear_filters")}</span>
                    </Button>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {t("showing_responses_count")
                        .replace("{shown}", String(filtered.length))
                        .replace("{total}", String(rows.length))}
                    </span>
                  </div>
                )}
              </div>

              <Card className="overflow-hidden">
                <div className="max-h-[64dvh] overflow-y-auto">
                  <Table className="min-w-[680px] tabular-nums">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="sticky top-0 z-[1] w-12 bg-slate-50">#</TableHead>
                        <TableHead className="sticky top-0 z-[1] bg-slate-50">
                          {t("university_id")}
                        </TableHead>
                        <TableHead className="sticky top-0 z-[1] bg-slate-50">
                          {t("full_name")}
                        </TableHead>
                        <TableHead className="sticky top-0 z-[1] bg-slate-50">
                          {t("phone")}
                        </TableHead>
                        <TableHead className="sticky top-0 z-[1] bg-slate-50">
                          {t("room")}
                        </TableHead>
                        {form.fields.map((f) => (
                          <TableHead key={f.id} className="sticky top-0 z-[1] bg-slate-50">
                            {f.label}
                          </TableHead>
                        ))}
                        {form.useLocation && (
                          <>
                            <TableHead className="sticky top-0 z-[1] bg-slate-50">
                              {t("form_coordinates")}
                            </TableHead>
                            <TableHead className="sticky top-0 z-[1] bg-slate-50">
                              {t("form_accuracy")}
                            </TableHead>
                          </>
                        )}
                        <TableHead className="sticky top-0 z-[1] bg-slate-50">
                          {t("submitted_at")}
                        </TableHead>
                        <TableHead className="sticky top-0 z-[1] bg-slate-50 text-end">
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
                              <Skeleton className="h-9 w-full rounded-lg" />
                              <Skeleton className="h-9 w-full rounded-lg" />
                              <Skeleton className="h-9 w-full rounded-lg" />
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
                            />
                          </TableCell>
                        </TableRow>
                      ) : (
                        filtered.map((r, idx) => (
                          <TableRow key={r.id}>
                            <TableCell className="whitespace-nowrap text-slate-500">
                              <span className="inline-flex items-center gap-2">
                                <span>{filtered.length - idx}</span>
                                {r.isManual && (
                                  <span title={r.addedBy ?? undefined}>
                                    <StatusBadge tone="info" label={t("form_manual_badge")} />
                                  </span>
                                )}
                              </span>
                            </TableCell>
                            <TableCell
                              dir="ltr"
                              className="whitespace-nowrap font-mono font-semibold text-slate-900"
                            >
                              {r.universityId}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <div className="font-medium text-slate-900">
                                {lang === "ar" && r.studentArabicName
                                  ? r.studentArabicName
                                  : r.studentName}
                              </div>
                              {lang === "ar" && r.studentArabicName ? (
                                <div className="text-[11px] text-slate-500">{r.studentName}</div>
                              ) : r.studentArabicName ? (
                                <div className="text-[11px] text-slate-500">
                                  {r.studentArabicName}
                                </div>
                              ) : null}
                            </TableCell>
                            <TableCell
                              dir="ltr"
                              className="whitespace-nowrap font-mono text-slate-700"
                            >
                              {r.studentPhone || "—"}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-slate-700">
                              {r.studentRoom || "—"}
                            </TableCell>
                            {form.fields.map((f) => {
                              const raw = r.answers[f.id];
                              const strVal = typeof raw === "string" ? raw : "";
                              const display = Array.isArray(raw) ? raw.join(", ") : strVal || "—";
                              return (
                                <TableCell
                                  key={f.id}
                                  className="max-w-[260px] truncate whitespace-nowrap text-slate-700"
                                  title={f.type === "file" ? undefined : display}
                                >
                                  {f.type === "file" && strVal ? (
                                    <FileThumb fileId={strVal} label={f.label} />
                                  ) : (
                                    display
                                  )}
                                </TableCell>
                              );
                            })}
                            {form.useLocation && (
                              <>
                                <TableCell dir="ltr" className="whitespace-nowrap font-mono">
                                  {r.latitude !== null && r.longitude !== null ? (
                                    <a
                                      href={`https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=19/${r.latitude}/${r.longitude}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-primary hover:underline"
                                    >
                                      <span>
                                        {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}
                                      </span>
                                      <ExternalLink className="h-3 w-3 rtl-flip" />
                                    </a>
                                  ) : (
                                    "—"
                                  )}
                                </TableCell>
                                <TableCell
                                  dir="ltr"
                                  className="whitespace-nowrap text-slate-700 tabular-nums"
                                >
                                  {r.accuracy !== null
                                    ? `±${Math.round(r.accuracy)} ${t("form_meter_unit")}`
                                    : "—"}
                                </TableCell>
                              </>
                            )}
                            <TableCell
                              dir="ltr"
                              className="whitespace-nowrap text-slate-500 tabular-nums"
                            >
                              {new Date(r.submittedAt).toLocaleString(
                                lang === "ar" ? "ar-SA" : "en-US",
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-end">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                shape="pill"
                                onClick={() => setResetTarget(r)}
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                aria-label={t("reset_response")}
                                title={t("reset_response")}
                                data-testid={`reset-response-${r.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </TabsContent>

            {form.fields.length > 0 && (
              <TabsContent value="summary" className="space-y-4">
                {rows.length === 0 ? (
                  <EmptyState icon={BarChart3} title={t("no_data")} />
                ) : (
                  summaries.map((s, idx) => (
                    <Card key={s.field.id} className="space-y-4 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <h2 className="text-sm font-semibold text-slate-900">
                          <span className="me-1.5 text-slate-400 tabular-nums">{idx + 1}.</span>
                          {s.field.label}
                        </h2>
                        <StatusBadge tone="neutral" label={t(`q_${s.field.type}`)} />
                      </div>

                      {s.isChoice ? (
                        <div className="space-y-4">
                          <div className="h-48 w-full min-w-0" dir="ltr">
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
                                  width={88}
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
                          <div className="space-y-2.5 border-t border-slate-100 pt-3">
                            {s.chartData.map((item, i) => (
                              <div key={item.name} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-medium text-slate-900">{item.name}</span>
                                  <span dir="ltr" className="shrink-0 text-slate-500 tabular-nums">
                                    {item.count} ({item.percent}%)
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${item.percent}%`,
                                      backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="max-h-48 space-y-1.5 divide-y divide-slate-100 overflow-y-auto">
                          {s.entries.length === 0 ? (
                            <p className="text-xs text-slate-500">{t("no_data")}</p>
                          ) : (
                            s.entries.map((entry, i) => (
                              <div
                                key={i}
                                className="flex items-center justify-between gap-3 pt-1.5 text-xs"
                              >
                                <span className="text-slate-500">
                                  {entry.user}{" "}
                                  <span dir="ltr" className="font-mono text-[11px] tabular-nums">
                                    ({entry.uid})
                                  </span>
                                </span>
                                <span className="text-end text-slate-900">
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
                    </Card>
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
