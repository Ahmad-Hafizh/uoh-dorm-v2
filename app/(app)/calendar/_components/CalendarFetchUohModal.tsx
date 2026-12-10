"use client";

import { useState } from "react";
import axios from "axios";
import { ChevronDown, ChevronUp, Globe, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  CALENDAR_TRANSPORT_ACTIONS,
  type AcademicCalendarCategoryValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";
import type { ParsedUohCalendarRow } from "@/lib/server/uoh-calendar-fetch";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CATEGORY_LABEL_KEY, TRANSPORT_ACTION_LABEL_KEY } from "../_lib/calendar-ui";

interface FetchUohRowState extends ParsedUohCalendarRow {
  action: "CREATE" | "UPDATE";
  selected: boolean;
}

interface FetchUohApiResponse {
  ok: boolean;
  sourceUrl: string;
  academicYear?: string;
  error?: string;
  rows: Array<ParsedUohCalendarRow & { action: "CREATE" | "UPDATE" }>;
}

interface CalendarFetchUohModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void | Promise<void>;
}

export function CalendarFetchUohModal({
  open,
  onOpenChange,
  onImported,
}: CalendarFetchUohModalProps) {
  const { t, lang, dir } = useI18n();
  const [fetching, setFetching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [rows, setRows] = useState<FetchUohRowState[]>([]);
  const [showNoise, setShowNoise] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (fetching || importing) return;
    if (!next) {
      setRows([]);
      setFetchError(null);
      setShowNoise(false);
    }
    onOpenChange(next);
  };

  const handleFetch = async () => {
    setFetching(true);
    setFetchError(null);
    setRows([]);
    try {
      const { data } = await api.post<FetchUohApiResponse>("/calendar/fetch-uoh", {});
      if (!data.ok) {
        setFetchError(data.error || t("cal_uoh_error_fallback"));
        return;
      }
      setRows(
        data.rows.map((r) => ({
          ...r,
          selected: r.selectedByDefault,
        })),
      );
    } catch (err) {
      setFetchError(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setFetching(false);
    }
  };

  const updateRow = (idx: number, patch: Partial<FetchUohRowState>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const selectedRows = rows.filter((r) => r.selected);
  const academicIndexed = rows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => !r.isNonAcademicNoise);
  const noiseIndexed = rows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => r.isNonAcademicNoise);

  const handleImportSelected = async () => {
    if (selectedRows.length === 0) return;
    setImporting(true);
    setFetchError(null);
    try {
      const { data } = await api.post<{
        createdCount: number;
        updatedCount: number;
        totalProcessed: number;
      }>("/calendar/import", {
        previewOnly: false,
        rows: selectedRows.map((r) => ({
          academicYear: r.academicYear,
          category: r.category,
          titleEn: r.titleEn,
          titleAr: r.titleAr,
          startDate: r.startDate,
          endDate: r.endDate,
          resumeDate: r.resumeDate,
          hijriLabel: r.hijriLabel,
          suggestedTransportAction: r.suggestedTransportAction,
          isPublished: true,
        })),
      });

      toast.success(
        t("cal_import_success_toast")
          .replace("{created}", String(data.createdCount))
          .replace("{updated}", String(data.updatedCount)),
      );
      setRows([]);
      onOpenChange(false);
      await onImported();
    } catch (err) {
      setFetchError(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="xl" data-testid="calendar-fetch-uoh-modal">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
              <Globe className="h-4.5 w-4.5" />
            </div>
            <div className="text-start">
              <DialogTitle className="type-section-title font-bold text-slate-900">
                {t("cal_uoh_title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {t("cal_uoh_desc")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="pillPrimary"
              disabled={fetching || importing}
              onClick={() => void handleFetch()}
              className="gap-1.5"
              data-testid="calendar-uoh-fetch-btn"
            >
              {fetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{fetching ? t("cal_uoh_fetching") : t("cal_uoh_fetch_btn")}</span>
            </Button>

            {rows.length > 0 && (
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {t("cal_uoh_selected_count").replace("{count}", String(selectedRows.length))}
              </span>
            )}
          </div>

          {fetchError && (
            <Alert variant="warning" size="slim">
              <div className="space-y-1 text-start">
                <p className="text-xs font-semibold">{fetchError}</p>
                <p className="text-xs opacity-90">{t("cal_uoh_error_fallback")}</p>
              </div>
            </Alert>
          )}

          {rows.length > 0 && (
            <div className="max-h-[52dvh] overflow-y-auto space-y-4 pe-1">
              {/* Group 1: Academic & Holidays */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 text-start">
                  {t("cal_uoh_academic_group").replace("{count}", String(academicIndexed.length))}
                </h3>
                <div className="space-y-2">
                  {academicIndexed.map(({ r, idx }) => (
                    <div
                      key={`${r.rowNumber}-${r.dedupKey}`}
                      className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <Checkbox
                          checked={r.selected}
                          onCheckedChange={(v) => updateRow(idx, { selected: v === true })}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 text-start">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              tone={r.action === "UPDATE" ? "info" : "success"}
                              label={
                                r.action === "UPDATE"
                                  ? t("cal_import_badge_update")
                                  : t("cal_import_badge_new")
                              }
                            />
                            <span
                              dir="ltr"
                              className="text-xs font-mono text-slate-500 tabular-nums"
                            >
                              {r.startDate === r.endDate
                                ? r.startDate
                                : `${r.startDate} – ${r.endDate}`}
                            </span>
                            {r.hijriLabel && (
                              <span className="text-xs text-slate-400">· {r.hijriLabel}</span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1">
                            {lang === "ar" ? r.titleAr : r.titleEn}
                          </p>
                          {lang === "en" && r.titleAr !== r.titleEn && (
                            <p dir="rtl" className="text-xs text-slate-500 text-start">
                              {r.titleAr}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 ps-6 sm:grid-cols-2">
                        <Select
                          value={r.category}
                          onValueChange={(v) =>
                            updateRow(idx, { category: v as AcademicCalendarCategoryValue })
                          }
                          dir={dir}
                        >
                          <SelectTrigger className="rounded-lg h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent dir={dir}>
                            {ACADEMIC_CALENDAR_CATEGORIES.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {t(CATEGORY_LABEL_KEY[cat])}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Select
                          value={r.suggestedTransportAction}
                          onValueChange={(v) =>
                            updateRow(idx, {
                              suggestedTransportAction: v as CalendarTransportActionValue,
                            })
                          }
                          dir={dir}
                        >
                          <SelectTrigger className="rounded-lg h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent dir={dir}>
                            {CALENDAR_TRANSPORT_ACTIONS.map((act) => (
                              <SelectItem key={act} value={act}>
                                {t(TRANSPORT_ACTION_LABEL_KEY[act])}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Group 2: Filtered Non-Academic Observances (Collapsible, unchecked by default) */}
              {noiseIndexed.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowNoise((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 text-start"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        {t("cal_uoh_noise_group").replace("{count}", String(noiseIndexed.length))}
                      </p>
                      <p className="text-[11px] text-slate-500">{t("cal_uoh_noise_hint")}</p>
                    </div>
                    {showNoise ? (
                      <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                    )}
                  </button>

                  {showNoise && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                      {noiseIndexed.map(({ r, idx }) => (
                        <label
                          key={`${r.rowNumber}-${r.dedupKey}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-slate-200/80 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Checkbox
                              checked={r.selected}
                              onCheckedChange={(v) => updateRow(idx, { selected: v === true })}
                            />
                            <span className="text-xs font-medium text-slate-700 truncate">
                              {r.titleAr}
                            </span>
                          </div>
                          <span dir="ltr" className="text-[11px] font-mono text-slate-400 shrink-0">
                            {r.startDate}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={importing}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          {rows.length > 0 && (
            <Button
              type="button"
              variant="pillPrimary"
              disabled={importing || selectedRows.length === 0}
              onClick={() => void handleImportSelected()}
              className="w-full sm:w-auto gap-1.5"
              data-testid="calendar-uoh-import-btn"
            >
              {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {t("cal_uoh_import_selected").replace("{count}", String(selectedRows.length))}
              </span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
