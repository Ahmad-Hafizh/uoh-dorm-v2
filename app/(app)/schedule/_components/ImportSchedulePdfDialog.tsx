"use client";

import axios from "axios";
import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Info,
  Laptop,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  ALL_DAYS,
  computeUniqueTotalCredits,
  formatMinuteTo24h,
  isOnlineScheduleEntry,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import {
  SCHEDULE_SESSION_TYPES,
  type ScheduleEntryInput,
  type ScheduleSessionTypeValue,
  type ScheduleSourceValue,
} from "@/lib/schedule/validation";
import type { SchedulePdfWarningCode } from "@/lib/schedule/pdf-parser";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { cn } from "@/lib/utils";
import type { EditableScheduleRow, ParseSchedulePdfResponse } from "../_lib/types";
import {
  DAY_LABEL_KEYS,
  editableRowToUpsertEntry,
  SESSION_TYPE_KEYS,
  validateEditableRow,
} from "../_lib/utils";

interface ImportSchedulePdfDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saving: boolean;
  hasExistingSchedule: boolean;
  onSaveImport: (params: {
    entries: ScheduleEntryInput[];
    source: ScheduleSourceValue;
    pdfFile: File | null;
  }) => Promise<boolean>;
}

const MAX_CLIENT_PDF_BYTES = 2 * 1024 * 1024;

const WARNING_KEY_MAP: Record<SchedulePdfWarningCode, string> = {
  UNSUPPORTED_OR_SCANNED_PDF: "sched_warn_unsupported_pdf",
  PAGE_LIMIT_TRUNCATED: "sched_warn_page_limit",
  UNIVERSITY_ID_MISMATCH: "sched_warn_university_id_mismatch",
  CREDITS_MISMATCH: "sched_warn_credits_mismatch",
  ROW_MISSING_DAY: "sched_warn_row_missing_day",
  ROW_MISSING_TIME: "sched_warn_row_missing_time",
  ROW_MISSING_LOCATION: "sched_warn_row_missing_location",
  SCHEDULE_OVERLAP: "sched_warn_schedule_overlap",
};

function createBlankRow(idx: number): EditableScheduleRow {
  return {
    tempId: `manual-import-row-${Date.now()}-${idx}`,
    crn: "",
    courseCode: "",
    section: "",
    courseName: "",
    creditHours: "",
    sessionType: "LECTURE",
    dayOfWeek: "",
    startTime: "08:00",
    endTime: "09:50",
    campus: "",
    building: "",
    room: "",
    instructor: "",
    color: "",
  };
}

export function ImportSchedulePdfDialog({
  open,
  onOpenChange,
  saving,
  hasExistingSchedule,
  onSaveImport,
}: ImportSchedulePdfDialogProps) {
  const { t, lang, dir } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<"upload" | "review">("upload");
  const [parsing, setParsing] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParseSchedulePdfResponse | null>(null);
  const [rows, setRows] = useState<EditableScheduleRow[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const resetState = () => {
    setStep("upload");
    setParsing(false);
    setPdfFile(null);
    setParseResult(null);
    setRows([]);
    setDragOver(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = (next: boolean) => {
    if (saving || parsing) return;
    if (!next) resetState();
    onOpenChange(next);
  };

  const processSelectedFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error(t("sched_err_pdf_only"));
      return;
    }
    if (file.size <= 0) {
      toast.error(t("sched_err_file_empty"));
      return;
    }
    if (file.size > MAX_CLIENT_PDF_BYTES) {
      toast.error(t("sched_err_pdf_too_large"));
      return;
    }

    setParsing(true);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const { data } = await api.post<ParseSchedulePdfResponse>("/schedules/parse-pdf", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setPdfFile(file);
      setParseResult(data);
      setRows(
        data.entries.map((e) => ({
          tempId: e.tempId,
          crn: e.crn ?? "",
          courseCode: e.courseCode ?? "",
          section: e.section ?? "",
          courseName: e.courseName ?? "",
          creditHours: e.creditHours != null ? String(e.creditHours) : "",
          sessionType: e.sessionType,
          dayOfWeek: e.dayOfWeek ?? "",
          startTime: e.startMinute != null ? formatMinuteTo24h(e.startMinute) : "",
          endTime: e.endMinute != null ? formatMinuteTo24h(e.endMinute) : "",
          campus: e.campus ?? "",
          building: e.building ?? "",
          room: e.room ?? "",
          instructor: e.instructor ?? "",
          color: "",
          missingLocationHint: e.reviewReasons.includes("ROW_MISSING_LOCATION"),
        })),
      );
      setStep("review");
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setParsing(false);
    }
  };

  const updateRow = <K extends keyof EditableScheduleRow>(
    tempId: string,
    field: K,
    value: EditableScheduleRow[K],
  ) => {
    setRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, [field]: value } : r)));
  };

  const toggleRowOnline = (tempId: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.tempId !== tempId) return r;
        const currentlyOnline = isOnlineScheduleEntry(r);
        if (!currentlyOnline) {
          const nextBuilding =
            r.building && isOnlineScheduleEntry({ building: r.building }) ? r.building : "Online";
          return { ...r, building: nextBuilding, room: "" };
        }
        return {
          ...r,
          building: isOnlineScheduleEntry({ building: r.building }) ? "" : r.building,
          room: isOnlineScheduleEntry({ room: r.room }) ? "" : r.room,
          campus: isOnlineScheduleEntry({ campus: r.campus }) ? "" : r.campus,
        };
      }),
    );
  };

  const removeRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const addRow = () => {
    setRows((prev) => [...prev, createBlankRow(prev.length + 1)]);
  };

  const validations = useMemo(
    () => rows.map((row) => ({ tempId: row.tempId, ...validateEditableRow(row) })),
    [rows],
  );

  const invalidCount = validations.filter((v) => !v.valid).length;
  const canSave = rows.length > 0 && invalidCount === 0 && !saving;

  const liveCredits = useMemo(() => {
    const creditLikes = rows.map((r) => {
      const n = r.creditHours.trim() === "" ? null : Number(r.creditHours.trim());
      return { crn: r.crn || null, creditHours: n !== null && Number.isFinite(n) ? n : null };
    });
    return computeUniqueTotalCredits(creditLikes) ?? 0;
  }, [rows]);

  const handleConfirmSave = async () => {
    if (!canSave) return;
    const entries = rows.map(editableRowToUpsertEntry);
    const source: ScheduleSourceValue = parseResult?.source ?? "MANUAL";
    const ok = await onSaveImport({ entries, source, pdfFile });
    if (ok) {
      resetState();
    }
  };

  const formatWarningText = (w: { code: SchedulePdfWarningCode; detail?: string }): string => {
    const base = t(WARNING_KEY_MAP[w.code]);
    if (w.code === "ROW_MISSING_LOCATION") {
      const countMatch = w.detail ? /(\d+)/.exec(w.detail) : null;
      const count = countMatch ? Number(countMatch[1]) : rows.filter((r) => r.missingLocationHint).length;
      if (count > 0) {
        return base.replace("{count}", String(count));
      }
      return base.replace("{count}", "1");
    }
    if (w.code === "CREDITS_MISMATCH") {
      const nums = w.detail ? [...w.detail.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => m[1]) : [];
      if (nums.length >= 2) {
        return `${base} (${nums[0]} / ${nums[1]})`;
      }
      return base;
    }
    if (w.code === "ROW_MISSING_DAY" || w.code === "ROW_MISSING_TIME" || w.code === "SCHEDULE_OVERLAP") {
      const countMatch = w.detail ? /(\d+)/.exec(w.detail) : null;
      if (countMatch) {
        return `${base} (${countMatch[1]})`;
      }
      return base;
    }
    if (lang === "en" && w.detail) {
      return `${base} (${w.detail})`;
    }
    return base;
  };
  const formatLabel =
    parseResult?.source === "PDF_SSB_DETAIL"
      ? t("sched_format_ssb")
      : parseResult?.source === "PDF_CLASSIC_GRID"
        ? t("sched_format_classic")
        : t("sched_format_unknown");

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className={cn(
          "w-[calc(100vw-2rem)] max-h-[90dvh] overflow-y-auto rounded-2xl",
          step === "review" ? "max-w-5xl" : "max-w-lg",
        )}
        data-testid="import-pdf-dialog"
      >
        <DialogHeader className="text-start">
          <DialogTitle className="text-lg font-semibold text-slate-900">
            {t("sched_import_dialog_title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {step === "upload" ? t("sched_import_step1_desc") : t("sched_import_step2_desc")}
          </DialogDescription>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold",
              step === "upload" ? "bg-primary text-white" : "bg-emerald-50 text-emerald-700",
            )}
          >
            {step === "review" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span>1</span>}
            <span>{t("sched_step_upload")}</span>
          </span>
          <span className="h-px flex-1 bg-slate-200" />
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold",
              step === "review" ? "bg-primary text-white" : "bg-slate-100 text-slate-500",
            )}
          >
            <span>2</span>
            <span>{t("sched_step_review")}</span>
          </span>
        </div>

        {step === "upload" ? (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void processSelectedFile(dropped);
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
                dragOver
                  ? "border-primary bg-blue-50/70"
                  : "border-slate-200 bg-slate-50/60 hover:border-slate-300",
              )}
            >
              <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-white text-primary shadow-control">
                {parsing ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <FileUp className="h-6 w-6" />
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {parsing ? t("sched_parsing_pdf") : t("sched_drop_pdf_prompt")}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {t("sched_supported_formats_note")}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) void processSelectedFile(selected);
                }}
              />
              <Button
                type="button"
                variant="pillPrimary"
                disabled={parsing}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 gap-1.5"
                data-testid="select-schedule-pdf-btn"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t("sched_choose_pdf")}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Metadata & Format Badges */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-primary">
                  {formatLabel}
                </span>
                {parseResult?.metadata.detectedTermLabel && (
                  <span className="rounded-full bg-white px-2.5 py-1 font-medium text-slate-700 border border-slate-200">
                    {parseResult.metadata.detectedTermLabel}
                  </span>
                )}
                <span className="rounded-full bg-white px-2.5 py-1 font-medium text-slate-700 border border-slate-200 tabular-nums">
                  {t("sched_credits_summary")}: {liveCredits}
                  {parseResult?.metadata.reportedTotalCredits != null
                    ? ` / ${parseResult.metadata.reportedTotalCredits}`
                    : ""}
                </span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetState}
                disabled={saving}
              >
                {t("sched_upload_another_pdf")}
              </Button>
            </div>

            {/* Replace-All Notice */}
            {hasExistingSchedule && (
              <Alert variant="warning" size="slim">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-xs font-medium text-amber-900">
                  {t("sched_replace_all_warning")}
                </span>
              </Alert>
            )}

            {/* Parser Warnings */}
            {parseResult && parseResult.warnings.length > 0 && (
              <div className="space-y-2">
                {parseResult.warnings.map((w, idx) => {
                  const isInfoHint = w.code === "ROW_MISSING_LOCATION";
                  const isError =
                    w.code === "UNSUPPORTED_OR_SCANNED_PDF" || w.code === "UNIVERSITY_ID_MISMATCH";
                  return (
                    <Alert
                      key={`${w.code}-${idx}`}
                      variant={isError ? "destructive" : isInfoHint ? "default" : "warning"}
                      size="slim"
                      className={
                        isInfoHint
                          ? "border-sky-200 bg-sky-50/80 text-sky-900 [&>svg]:text-sky-600"
                          : undefined
                      }
                    >
                      {isInfoHint ? (
                        <Info className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      <div className="text-xs font-medium">{formatWarningText(w)}</div>
                    </Alert>
                  );
                })}
              </div>
            )}

            {/* Editable Rows */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700 tabular-nums">
                  {t("sched_parsed_sessions_count")} ({rows.length})
                  {invalidCount > 0 && (
                    <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                      {invalidCount} {t("sched_rows_need_review")}
                    </span>
                  )}
                </p>
                <Button
                  type="button"
                  variant="pillSecondary"
                  size="sm"
                  onClick={addRow}
                  className="gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("sched_add_row")}</span>
                </Button>
              </div>

              {rows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                  {t("sched_no_parsed_rows")}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[44dvh] overflow-y-auto pe-1">
                  {rows.map((row, idx) => {
                    const check = validations[idx];
                    const needsFix = check && !check.valid;
                    const isOnline = isOnlineScheduleEntry(row);
                    const hasLocationHint =
                      Boolean(row.missingLocationHint) &&
                      !isOnline &&
                      !row.building.trim() &&
                      !row.room.trim();

                    return (
                      <div
                        key={row.tempId}
                        className={cn(
                          "rounded-2xl border p-3 space-y-2.5 transition-colors",
                          needsFix
                            ? "border-amber-300 bg-amber-50/60"
                            : isOnline
                              ? "border-sky-200/90 bg-sky-50/25"
                              : "border-slate-200 bg-white",
                        )}
                      >
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-start">
                          <div className="sm:col-span-4 space-y-1">
                            <label className="text-[11px] font-medium text-slate-500">
                              {t("sched_field_course_name")}
                            </label>
                            <Input
                              value={row.courseName}
                              onChange={(e) => updateRow(row.tempId, "courseName", e.target.value)}
                              className={cn(
                                "h-9 text-sm",
                                check?.missingName && "border-rose-400",
                              )}
                              placeholder={t("sched_placeholder_course_name")}
                            />
                          </div>

                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-medium text-slate-500">
                              {t("sched_field_course_code")}
                            </label>
                            <Input
                              dir="ltr"
                              value={row.courseCode}
                              onChange={(e) => updateRow(row.tempId, "courseCode", e.target.value)}
                              className="h-9 text-sm"
                              placeholder="SHAR 220"
                            />
                          </div>

                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-medium text-slate-500">
                              {t("sched_field_day")}
                            </label>
                            <Select
                              dir={dir}
                              value={row.dayOfWeek || "__unset__"}
                              onValueChange={(v) =>
                                updateRow(
                                  row.tempId,
                                  "dayOfWeek",
                                  v === "__unset__" ? "" : (v as ScheduleDayOfWeek),
                                )
                              }
                            >
                              <SelectTrigger
                                className={cn(
                                  "h-9 rounded-lg text-sm",
                                  check?.missingDay && "border-amber-500 bg-white",
                                )}
                              >
                                <SelectValue placeholder={t("sched_select_day")} />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__unset__">{t("sched_select_day")}</SelectItem>
                                {ALL_DAYS.map((day) => (
                                  <SelectItem key={day} value={day}>
                                    {t(DAY_LABEL_KEYS[day].full)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 sm:col-span-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-slate-500">
                                {t("sched_field_start_time")}
                              </label>
                              <Input
                                type="time"
                                dir="ltr"
                                value={row.startTime}
                                onChange={(e) => updateRow(row.tempId, "startTime", e.target.value)}
                                className={cn(
                                  "h-9 text-xs",
                                  check?.invalidTime && "border-rose-400",
                                )}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-slate-500">
                                {t("sched_field_end_time")}
                              </label>
                              <Input
                                type="time"
                                dir="ltr"
                                value={row.endTime}
                                onChange={(e) => updateRow(row.tempId, "endTime", e.target.value)}
                                className={cn(
                                  "h-9 text-xs",
                                  check?.invalidTime && "border-rose-400",
                                )}
                              />
                            </div>
                          </div>

                          <div className="flex justify-end sm:col-span-1 sm:pt-5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeRow(row.tempId)}
                              aria-label={t("delete")}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-7 items-center">
                          <Input
                            dir="ltr"
                            value={row.crn}
                            onChange={(e) => updateRow(row.tempId, "crn", e.target.value)}
                            className="h-8 text-xs"
                            placeholder={t("sched_field_crn")}
                          />
                          <Input
                            dir="ltr"
                            value={row.section}
                            onChange={(e) => updateRow(row.tempId, "section", e.target.value)}
                            className="h-8 text-xs"
                            placeholder={t("sched_field_section")}
                          />
                          <Input
                            value={row.building}
                            onChange={(e) => updateRow(row.tempId, "building", e.target.value)}
                            disabled={isOnline}
                            className={cn(
                              "h-8 text-xs",
                              hasLocationHint && "border-sky-300 bg-sky-50/60",
                              isOnline && "bg-slate-100 text-slate-500",
                            )}
                            placeholder={t("sched_field_building")}
                          />
                          <Input
                            dir="ltr"
                            value={row.room}
                            onChange={(e) => updateRow(row.tempId, "room", e.target.value)}
                            disabled={isOnline}
                            className={cn(
                              "h-8 text-xs",
                              hasLocationHint && "border-sky-300 bg-sky-50/60",
                              isOnline && "bg-slate-100 text-slate-500",
                            )}
                            placeholder={t("sched_field_room")}
                          />
                          <button
                            type="button"
                            onClick={() => toggleRowOnline(row.tempId)}
                            aria-pressed={isOnline}
                            data-testid={`import-row-online-toggle-${idx}`}
                            className={cn(
                              "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors",
                              isOnline
                                ? "border-sky-300 bg-sky-100 text-sky-800 hover:bg-sky-200/70"
                                : hasLocationHint
                                  ? "border-sky-300 bg-white text-sky-700 hover:bg-sky-50"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                            )}
                          >
                            <Laptop className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              {isOnline ? t("sched_online_badge") : t("sched_mark_online")}
                            </span>
                          </button>
                          <Select
                            dir={dir}
                            value={row.sessionType}
                            onValueChange={(v) =>
                              updateRow(row.tempId, "sessionType", v as ScheduleSessionTypeValue)
                            }
                          >
                            <SelectTrigger className="h-8 rounded-lg text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {SCHEDULE_SESSION_TYPES.map((st) => (
                                <SelectItem key={st} value={st}>
                                  {t(SESSION_TYPE_KEYS[st].full)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            value={row.instructor}
                            onChange={(e) => updateRow(row.tempId, "instructor", e.target.value)}
                            className="h-8 text-xs"
                            placeholder={t("sched_field_instructor")}
                          />
                        </div>

                        {hasLocationHint && (
                          <p className="flex items-center gap-1.5 text-[11px] font-medium text-sky-700">
                            <Info className="h-3.5 w-3.5 shrink-0" />
                            <span>{t("sched_missing_location_hint")}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={saving || parsing}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          {step === "review" && (
            <Button
              type="button"
              variant="pillPrimary"
              disabled={!canSave}
              onClick={() => void handleConfirmSave()}
              className="w-full sm:w-auto gap-1.5"
              data-testid="confirm-import-schedule-btn"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t("sched_save_schedule")}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
