"use client";

import { useRef, useState } from "react";
import axios from "axios";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, API, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import type { ClassifiedCalendarImportRow, CalendarImportRowError } from "@/lib/server/calendar-import";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL_KEY, CATEGORY_STYLE } from "../_lib/calendar-ui";

interface ImportPreviewResponse {
  previewOnly: boolean;
  validRows: ClassifiedCalendarImportRow[];
  errors: CalendarImportRowError[];
  newCount: number;
  updateCount: number;
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    newCount?: number;
    updateCount?: number;
  };
}

interface CalendarImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void | Promise<void>;
}

export function CalendarImportModal({
  open,
  onOpenChange,
  onImported,
}: CalendarImportModalProps) {
  const { t, lang } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetState = () => {
    setSelectedFile(null);
    setPreview(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleOpenChange = (next: boolean) => {
    if (importing || previewing) return;
    if (!next) resetState();
    onOpenChange(next);
  };

  const handleFilePicked = async (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setPreview(null);
    setErrorMsg(null);
    setPreviewing(true);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("previewOnly", "true");
      const { data } = await api.post<ImportPreviewResponse>("/calendar/import", fd);
      setPreview(data);
    } catch (err) {
      setErrorMsg(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setPreviewing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFile || !preview || preview.validRows.length === 0) return;
    setImporting(true);
    setErrorMsg(null);

    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("previewOnly", "false");
      const { data } = await api.post<{
        createdCount: number;
        updatedCount: number;
        totalProcessed: number;
      }>("/calendar/import", fd);

      toast.success(
        t("cal_import_success_toast")
          .replace("{created}", String(data.createdCount))
          .replace("{updated}", String(data.updatedCount)),
      );
      resetState();
      onOpenChange(false);
      await onImported();
    } catch (err) {
      setErrorMsg(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setImporting(false);
    }
  };

  const newCount = preview?.newCount ?? 0;
  const updateCount = preview?.updateCount ?? 0;
  const errorCount = preview?.errors.length ?? 0;

  const confirmButtonLabel =
    updateCount === 0
      ? t("cal_import_confirm_new").replace("{count}", String(newCount))
      : newCount === 0
        ? t("cal_import_confirm_update").replace("{count}", String(updateCount))
        : t("cal_import_confirm_mixed")
            .replace("{newCount}", String(newCount))
            .replace("{updateCount}", String(updateCount));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="xl" data-testid="calendar-import-modal">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div className="text-start">
              <DialogTitle className="type-section-title font-bold text-slate-900">
                {t("cal_import_title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {t("cal_import_desc")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Template download + File picker */}
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-start">
              <p className="text-sm font-semibold text-slate-900">
                {selectedFile ? selectedFile.name : t("cal_import_select_file")}
              </p>
              <p className="type-meta text-slate-500">{t("cal_import_file_hint")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button asChild type="button" variant="pillSecondary" size="sm" className="gap-1.5">
                <a href={`${API}/calendar/template?lang=${lang}`}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{t("cal_import_download_tpl")}</span>
                </a>
              </Button>
              <Button
                type="button"
                variant="pillPrimary"
                size="sm"
                disabled={previewing || importing}
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5"
              >
                {previewing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{t("cal_import_select_file")}</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(e) => void handleFilePicked(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 text-start">
              {errorMsg}
            </div>
          )}

          {preview && (
            <div className="space-y-3">
              {/* Summary Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  tone="success"
                  label={t("cal_import_preview_new").replace("{count}", String(newCount))}
                />
                <StatusBadge
                  tone="info"
                  label={t("cal_import_preview_updates").replace("{count}", String(updateCount))}
                />
                {errorCount > 0 && (
                  <StatusBadge
                    tone="destructive"
                    label={t("cal_import_preview_errors").replace("{count}", String(errorCount))}
                  />
                )}
              </div>

              {/* Row Errors */}
              {preview.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto rounded-2xl border border-rose-200 bg-rose-50/70 p-3 space-y-1 text-start">
                  {preview.errors.slice(0, 20).map((err, idx) => (
                    <p key={`${err.rowNumber}-${idx}`} className="text-xs text-rose-800">
                      <span className="font-bold tabular-nums">#{err.rowNumber}</span>
                      {err.title ? ` (${err.title})` : ""}: {err.message}
                    </p>
                  ))}
                </div>
              )}

              {/* Valid Preview Table */}
              {preview.validRows.length > 0 && (
                <div className="max-h-72 overflow-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[540px] border-collapse text-start">
                    <thead className="sticky top-0 bg-slate-50 text-xs font-semibold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 text-start">{t("cal_import_col_action")}</th>
                        <th className="px-3 py-2 text-start">{t("cal_import_col_category")}</th>
                        <th className="px-3 py-2 text-start">{t("cal_import_col_dates")}</th>
                        <th className="px-3 py-2 text-start">{t("cal_import_col_title")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {preview.validRows.slice(0, 100).map((row) => (
                        <tr key={`${row.rowNumber}-${row.dedupKey}`} className="hover:bg-slate-50/60">
                          <td className="px-3 py-2 whitespace-nowrap">
                            <StatusBadge
                              tone={row.action === "UPDATE" ? "info" : "success"}
                              label={
                                row.action === "UPDATE"
                                  ? t("cal_import_badge_update")
                                  : t("cal_import_badge_new")
                              }
                            />
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                                CATEGORY_STYLE[row.category].badge,
                              )}
                            >
                              {t(CATEGORY_LABEL_KEY[row.category])}
                            </span>
                          </td>
                          <td dir="ltr" className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                            {row.startDate === row.endDate
                              ? row.startDate
                              : `${row.startDate} → ${row.endDate}`}
                          </td>
                          <td className="px-3 py-2 text-slate-800 font-medium">
                            {lang === "ar" ? row.titleAr || row.titleEn : row.titleEn || row.titleAr}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
          {preview && preview.validRows.length > 0 && (
            <Button
              type="button"
              variant="pillPrimary"
              disabled={importing}
              onClick={() => void handleConfirmImport()}
              className="w-full sm:w-auto gap-1.5"
              data-testid="calendar-import-confirm-btn"
            >
              {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{confirmButtonLabel}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
