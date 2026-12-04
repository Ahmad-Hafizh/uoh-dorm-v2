"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  BarChart3,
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

export function ResponsesView({ form }: { form: AdminFormDto }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isClient = useSyncExternalStore(emptySubscribe, getIsClient, getServerIsClient);
  const [rows, setRows] = useState<SubmissionDto[]>([]);
  const [nonResponders, setNonResponders] = useState<NonResponderDto[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettingData>(DEFAULT_SYSTEM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filterFieldId, setFilterFieldId] = useState<string>("ALL");
  const [filterOption, setFilterOption] = useState<string>("ALL");
  const [manualOpen, setManualOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<SubmissionDto | null>(null);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const encodedId = encodeURIComponent(form.id);
      const [{ data: responsesData }, { data: nonRespData }, { data: settingsData }] =
        await Promise.all([
          api.get<SubmissionDto[]>(`/forms/${encodedId}/responses`),
          api.get<NonResponderDto[]>(`/forms/${encodedId}/non-responders`).catch(() => ({
            data: [] as NonResponderDto[],
          })),
          api.get<SystemSettingData>("/settings/system").catch(() => ({ data: null })),
        ]);
      setRows(responsesData);
      setNonResponders(Array.isArray(nonRespData) ? nonRespData : []);
      if (settingsData && typeof settingsData === "object") {
        setSystemSettings((prev) => ({ ...prev, ...settingsData }));
      }
    } finally {
      setLoading(false);
    }
  }, [form.id]);

  useEffect(() => {
    load();
  }, [load]);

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
      await load();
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

      <div className="space-y-6 print:hidden">
        <div className="space-y-3">
          <Link
            href={`/forms/${form.id}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.06)] hover:bg-slate-50"
            aria-label={t("form_back_to_forms")}
          >
            <ArrowLeft className="h-4 w-4 rtl-flip" />
          </Link>

          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#242427]">
                {form.title}
              </h1>
              <span className="text-sm font-medium text-[#77777f] tabular-nums">
                {rows.length} {t("responses_count")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#0864fc] px-4 text-sm font-semibold text-white hover:bg-[#0864fc]/90"
              >
                <Plus className="h-4 w-4" />
                {t("form_manual_entry")}
              </button>
              <button
                type="button"
                onClick={handlePrintReport}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                data-testid="print-form-report-btn"
              >
                <Printer className="h-4 w-4" />
                {t("print_save_pdf")}
              </button>
              {rows.length > 0 && (
                <>
                  <a
                    href={exportXlsxUrl}
                    download
                    data-testid="export-form-xlsx-btn"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-emerald-700 bg-white px-4 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {t("export_xlsx")}
                  </a>
                  <a
                    href={exportCsvUrl}
                    download
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-[#003b9e] bg-white px-4 text-sm font-semibold text-[#003b9e] hover:bg-[#003b9e]/5"
                  >
                    <Download className="h-4 w-4" />
                    {t("export_csv")}
                  </a>
                </>
              )}
            </div>
          </div>
        </div>

        <Tabs defaultValue="table" className="space-y-4">
          <TabsList className="bg-[#efeff0] p-1 rounded-full">
            <TabsTrigger value="table" className="gap-1.5 rounded-full text-xs">
              <ListFilter className="h-3.5 w-3.5" />
              {t("responses_table")} ({rows.length})
            </TabsTrigger>
            {form.fields.length > 0 && (
              <TabsTrigger value="summary" className="gap-1.5 rounded-full text-xs">
                <BarChart3 className="h-3.5 w-3.5" />
                {t("responses_summary")}
              </TabsTrigger>
            )}
            <TabsTrigger
              value="not_responded"
              className="gap-1.5 rounded-full text-xs"
              data-testid="tab-not-responded"
            >
              <UserX className="h-3.5 w-3.5" />
              {t("not_responded")} ({nonResponders.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="table" className="space-y-4">
            {/* Search & Question/Option Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="relative block flex-1 min-w-[220px] max-w-md">
                <Search className="h-4 w-4 text-[#77777f] pointer-events-none absolute start-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("search_responses")}
                  className="w-full min-h-10 rounded-full bg-white ps-11 pe-4 text-sm text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] border-[1.5px] border-transparent focus:border-[#0864fc] focus:outline-none"
                />
              </label>

              {choiceFields.length > 0 && (
                <>
                  <Select
                    value={filterFieldId}
                    onValueChange={(val) => {
                      setFilterFieldId(val);
                      setFilterOption("ALL");
                    }}
                  >
                    <SelectTrigger className="w-[190px] h-10 rounded-full bg-white text-xs border-slate-200">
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
                      <SelectTrigger className="w-[180px] h-10 rounded-full bg-white text-xs border-slate-200">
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
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setQuery("");
                      setFilterFieldId("ALL");
                      setFilterOption("ALL");
                    }}
                    className="h-8 gap-1 rounded-full text-xs text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t("clear_filters")}
                  </Button>
                  <span className="text-xs text-[#77777f] tabular-nums">
                    {t("showing_responses_count")
                      .replace("{shown}", String(filtered.length))
                      .replace("{total}", String(rows.length))}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-[18px] bg-white shadow-[0_1px_3px_rgba(0,0,0,.06)] overflow-hidden">
              <div className="max-h-[64dvh] overflow-auto">
                <table className="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
                  <thead>
                    <tr>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c] w-12">
                        #
                      </th>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("university_id")}
                      </th>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("full_name")}
                      </th>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("phone")}
                      </th>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("room")}
                      </th>
                      {form.fields.map((f) => (
                        <th
                          key={f.id}
                          className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]"
                        >
                          {f.label}
                        </th>
                      ))}
                      {form.useLocation && (
                        <>
                          <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                            {t("form_coordinates")}
                          </th>
                          <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                            {t("form_accuracy")}
                          </th>
                        </>
                      )}
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-start text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("submitted_at")}
                      </th>
                      <th className="sticky top-0 z-[1] whitespace-nowrap bg-[#eef1f6] px-4 py-3.5 text-end text-[11px] font-bold uppercase tracking-wide text-[#5f6b7c]">
                        {t("actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td
                          colSpan={8 + form.fields.length + (form.useLocation ? 2 : 0)}
                          className="px-4 py-12 text-center text-sm text-[#77777f]"
                        >
                          Loading…
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8 + form.fields.length + (form.useLocation ? 2 : 0)}
                          className="px-4 py-12 text-center text-sm text-[#77777f]"
                        >
                          {hasActiveFilters ? t("no_matching_responses") : t("no_data")}
                        </td>
                      </tr>
                    ) : (
                      filtered.map((r, idx) => (
                        <tr key={r.id} className="hover:bg-[#f4f8ff]">
                          <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 text-[#77777f]">
                            <span className="inline-flex items-center gap-2">
                              {filtered.length - idx}
                              {r.isManual && (
                                <span
                                  title={r.addedBy ?? undefined}
                                  className="rounded-full bg-[#eaf2ff] px-2 py-px text-[11px] font-medium text-[#003b9e]"
                                >
                                  {t("form_manual_badge")}
                                </span>
                              )}
                            </span>
                          </td>
                          <td
                            className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 font-mono font-semibold text-[#242427]"
                            dir="ltr"
                          >
                            {r.universityId}
                          </td>
                          <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5">
                            <div className="font-medium text-[#242427]">
                              {lang === "ar" && r.studentArabicName
                                ? r.studentArabicName
                                : r.studentName}
                            </div>
                            {lang === "ar" && r.studentArabicName ? (
                              <div className="text-[11px] text-[#77777f]">{r.studentName}</div>
                            ) : r.studentArabicName ? (
                              <div className="text-[11px] text-[#77777f]">
                                {r.studentArabicName}
                              </div>
                            ) : null}
                          </td>
                          <td
                            className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 font-mono text-[#242427]"
                            dir="ltr"
                          >
                            {r.studentPhone || "—"}
                          </td>
                          <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 text-[#242427]">
                            {r.studentRoom || "—"}
                          </td>
                          {form.fields.map((f) => {
                            const raw = r.answers[f.id];
                            const strVal = typeof raw === "string" ? raw : "";
                            const display = Array.isArray(raw) ? raw.join(", ") : strVal || "—";
                            return (
                              <td
                                key={f.id}
                                className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 max-w-[260px] truncate text-[#242427]"
                                title={f.type === "file" ? undefined : display}
                              >
                                {f.type === "file" && strVal ? (
                                  <FileThumb fileId={strVal} label={f.label} />
                                ) : (
                                  display
                                )}
                              </td>
                            );
                          })}
                          {form.useLocation && (
                            <>
                              <td
                                className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 font-mono"
                                dir="ltr"
                              >
                                {r.latitude !== null && r.longitude !== null ? (
                                  <a
                                    href={`https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=19/${r.latitude}/${r.longitude}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#0864fc] hover:underline inline-flex items-center gap-1"
                                  >
                                    {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 text-[#242427]">
                                {r.accuracy !== null ? `±${Math.round(r.accuracy)} m` : "—"}
                              </td>
                            </>
                          )}
                          <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 text-[#77777f]">
                            {new Date(r.submittedAt).toLocaleString(
                              lang === "ar" ? "ar-SA" : "en-US",
                            )}
                          </td>
                          <td className="whitespace-nowrap border-b border-[#eef0f3] px-4 py-3.5 text-end">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => setResetTarget(r)}
                              className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                              title={t("reset_response")}
                              data-testid={`reset-response-${r.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {form.fields.length > 0 && (
            <TabsContent value="summary" className="space-y-4">
              {rows.length === 0 ? (
                <div className="rounded-[18px] bg-white p-10 text-center text-sm text-[#77777f] shadow-[0_1px_3px_rgba(0,0,0,.06)]">
                  {t("no_data")}
                </div>
              ) : (
                summaries.map((s, idx) => (
                  <div
                    key={s.field.id}
                    className="rounded-[18px] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#eef0f3] pb-2.5">
                      <h3 className="font-semibold text-sm text-[#242427]">
                        <span className="text-[#77777f] me-1.5">{idx + 1}.</span>
                        {s.field.label}
                      </h3>
                      <span className="rounded-full bg-[#efeff0] px-2.5 py-0.5 text-[11px] font-medium text-[#5f6b7c]">
                        {t(`q_${s.field.type}`)}
                      </span>
                    </div>

                    {s.isChoice ? (
                      <div className="space-y-4">
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={s.chartData}
                              layout="vertical"
                              margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                            >
                              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                              <YAxis
                                dataKey="name"
                                type="category"
                                width={120}
                                tick={{ fontSize: 11 }}
                              />
                              <Tooltip
                                formatter={(value) => [`${value} ${t("responses_count")}`, "Total"]}
                                contentStyle={{ fontSize: 12, borderRadius: 10 }}
                              />
                              <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                                {s.chartData.map((_, i) => (
                                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 pt-2 border-t border-[#eef0f3]">
                          {s.chartData.map((item, i) => (
                            <div key={item.name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#242427]">{item.name}</span>
                                <span className="text-[#77777f] tabular-nums">
                                  {item.count} ({item.percent}%)
                                </span>
                              </div>
                              <div className="h-2 w-full bg-[#efeff0] rounded-full overflow-hidden">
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
                      <div className="max-h-48 overflow-y-auto divide-y divide-[#eef0f3] space-y-1.5">
                        {s.entries.length === 0 ? (
                          <p className="text-xs text-[#77777f]">{t("no_data")}</p>
                        ) : (
                          s.entries.map((entry, i) => (
                            <div
                              key={i}
                              className="pt-1.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="text-[#77777f]">
                                {entry.user}{" "}
                                <span className="font-mono text-[10px]">({entry.uid})</span>
                              </span>
                              <span className="text-[#242427] text-end">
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
                  </div>
                ))
              )}
            </TabsContent>
          )}

          <TabsContent value="not_responded">
            <NonRespondersTab form={form} nonResponders={nonResponders} loading={loading} />
          </TabsContent>
        </Tabs>

        <ManualEntryDialog
          open={manualOpen}
          onOpenChange={setManualOpen}
          formId={form.id}
          fields={form.fields}
          onAdded={load}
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
