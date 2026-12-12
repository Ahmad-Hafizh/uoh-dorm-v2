"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Laptop,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { api, API, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { parseTime24hToMinute } from "@/lib/schedule/time";
import type { ExamSlotTypeValue } from "@/lib/schedule/exam-validation";
import type { ExamMasterEntryDto } from "@/lib/server/exams";
import type { TransportZoneDto } from "@/lib/server/transport-config";
import type {
  ClassifiedExamImportRow,
  ExamImportRowError,
  ParseExamMasterUploadResult,
} from "@/lib/server/exam-import";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface ExamMasterListResponse {
  term: { id: string; code: string; nameEn: string; nameAr: string } | null;
  entries: ExamMasterEntryDto[];
  faculties: string[];
  dates: string[];
}

interface ExamImportPreviewResponse {
  validRows: ClassifiedExamImportRow[];
  errors: ExamImportRowError[];
  newCount?: number;
  updateCount?: number;
  summary: ParseExamMasterUploadResult["summary"] & {
    newCount?: number;
    updateCount?: number;
  };
}

interface ExamMasterTabProps {
  termId: string | null;
  zones: TransportZoneDto[];
  isAdmin: boolean;
  onChanged: () => Promise<void>;
}

interface ExamFormState {
  courseCode: string;
  courseNameEn: string;
  courseNameAr: string;
  faculty: string;
  slotType: ExamSlotTypeValue;
  examDate: string;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  building: string;
  room: string;
  zoneId: string;
  notes: string;
}

const EMPTY_FORM: ExamFormState = {
  courseCode: "",
  courseNameEn: "",
  courseNameAr: "",
  faculty: "",
  slotType: "REGULAR",
  examDate: "",
  startTime: "09:00",
  endTime: "11:00",
  isOnline: false,
  building: "",
  room: "",
  zoneId: "",
  notes: "",
};

export function ExamMasterTab({ termId, zones, isAdmin, onChanged }: ExamMasterTabProps) {
  const { t, lang, dir } = useI18n();

  const [search, setSearch] = useState("");
  const [facultyFilter, setFacultyFilter] = useState("");
  const [slotFilter, setSlotFilter] = useState<"" | ExamSlotTypeValue>("");
  const [dateFilter, setDateFilter] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  const [fetched, setFetched] = useState<{
    key: string;
    data: ExamMasterListResponse | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const requestKey = `${termId ?? ""}|${facultyFilter}|${slotFilter}|${dateFilter}|${search.trim()}|${reloadNonce}`;
  const isLoading = fetched.key !== requestKey;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (termId) params.set("termId", termId);
        if (facultyFilter) params.set("faculty", facultyFilter);
        if (slotFilter) params.set("slotType", slotFilter);
        if (dateFilter) params.set("date", dateFilter);
        if (search.trim()) params.set("search", search.trim());
        const { data } = await api.get<ExamMasterListResponse>(
          `/exams/master${params.toString() ? `?${params.toString()}` : ""}`,
        );
        if (active) setFetched({ key: requestKey, data, error: null });
      } catch (err) {
        if (active) {
          const detail = axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined;
          setFetched({ key: requestKey, data: null, error: formatApiError(detail) });
        }
      }
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dateFilter, facultyFilter, reloadNonce, requestKey, search, slotFilter, termId]);

  // Add / Edit Exam Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExamMasterEntryDto | null>(null);
  const [form, setForm] = useState<ExamFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<ExamMasterEntryDto | null>(null);
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<
    { type: "faculty"; faculty: string; count: number } | { type: "term"; count: number } | null
  >(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Bulk Import Dialog
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewData, setPreviewData] = useState<ExamImportPreviewResponse | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (entry: ExamMasterEntryDto) => {
    setEditing(entry);
    setForm({
      courseCode: entry.courseCode,
      courseNameEn: entry.courseNameEn ?? "",
      courseNameAr: entry.courseNameAr ?? "",
      faculty: entry.faculty ?? "",
      slotType: entry.slotType,
      examDate: entry.examDate,
      startTime: entry.startTime,
      endTime: entry.endTime,
      isOnline: entry.isOnline,
      building: entry.building ?? "",
      room: entry.room ?? "",
      zoneId: entry.zoneId ?? "",
      notes: entry.notes ?? "",
    });
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const startMinute = parseTime24hToMinute(form.startTime);
      const endMinute = parseTime24hToMinute(form.endTime);
      const payload = {
        ...(termId ? { termId } : {}),
        courseCode: form.courseCode.trim(),
        courseNameEn: form.courseNameEn.trim() || null,
        courseNameAr: form.courseNameAr.trim() || null,
        faculty: form.faculty.trim() || null,
        slotType: form.slotType,
        examDate: form.examDate,
        startMinute,
        endMinute,
        isOnline: form.isOnline,
        building: form.building.trim() || null,
        room: form.room.trim() || null,
        zoneId: form.zoneId || null,
        notes: form.notes.trim() || null,
      };
      if (editing) {
        await api.patch(`/exams/master/${encodeURIComponent(editing.id)}`, payload);
      } else {
        await api.post("/exams/master", payload);
      }
      toast.success(t("exam_master_saved_toast"));
      setDialogOpen(false);
      setReloadNonce((n) => n + 1);
      await onChanged();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await api.delete(`/exams/master/${encodeURIComponent(deleting.id)}`);
      toast.success(t("exam_master_deleted_toast"));
      setDeleting(null);
      setReloadNonce((n) => n + 1);
      await onChanged();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!bulkDeleteTarget) return;
    setBulkDeleting(true);
    try {
      const params = new URLSearchParams();
      if (termId) params.set("termId", termId);
      if (bulkDeleteTarget.type === "faculty") {
        params.set("faculty", bulkDeleteTarget.faculty);
      }
      const { data } = await api.delete<{ deletedCount: number }>(
        `/exams/master${params.toString() ? `?${params.toString()}` : ""}`,
      );
      toast.success(
        t("exam_bulk_delete_success_toast").replace("{count}", String(data.deletedCount)),
      );
      if (bulkDeleteTarget.type === "faculty") {
        setFacultyFilter("");
      }
      setBulkDeleteTarget(null);
      setReloadNonce((n) => n + 1);
      await onChanged();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDownloadTemplate = () => {
    window.open(
      `${API}/exams/master/template?lang=${lang}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleFileChange = async (file: File | null) => {
    setImportFile(file);
    setPreviewData(null);
    if (!file) return;

    setPreviewLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (termId) fd.append("termId", termId);
      fd.append("previewOnly", "true");
      const { data } = await api.post<ExamImportPreviewResponse>("/exams/master/import", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPreviewData(data);
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importFile || !previewData || previewData.validRows.length === 0) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      if (termId) fd.append("termId", termId);
      fd.append("previewOnly", "false");
      const { data } = await api.post<{
        importedCount: number;
        createdCount?: number;
        updatedCount?: number;
        totalProcessed?: number;
      }>("/exams/master/import", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const total = data.totalProcessed ?? data.importedCount;
      toast.success(
        t("exam_import_success_toast").replace("{count}", String(total)),
      );
      setImportOpen(false);
      setImportFile(null);
      setPreviewData(null);
      setReloadNonce((n) => n + 1);
      await onChanged();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setImporting(false);
    }
  };

  const entries = fetched.data?.entries ?? [];
  const faculties = fetched.data?.faculties ?? [];
  const dates = fetched.data?.dates ?? [];

  const previewNewCount =
    previewData?.summary.newCount ??
    previewData?.newCount ??
    previewData?.validRows.filter((r) => r.action === "CREATE").length ??
    0;
  const previewUpdateCount =
    previewData?.summary.updateCount ??
    previewData?.updateCount ??
    previewData?.validRows.filter((r) => r.action === "UPDATE").length ??
    0;

  const confirmImportLabel = (() => {
    if (!previewData || previewData.validRows.length === 0) {
      return t("exam_import_confirm_btn").replace("{count}", "0");
    }
    if (previewUpdateCount === 0) {
      return t("exam_import_confirm_btn").replace("{count}", String(previewNewCount));
    }
    if (previewNewCount === 0) {
      return t("exam_import_confirm_update_btn").replace("{count}", String(previewUpdateCount));
    }
    return t("exam_import_confirm_mixed_btn")
      .replace("{newCount}", String(previewNewCount))
      .replace("{updateCount}", String(previewUpdateCount));
  })();

  return (
    <div className="space-y-4" data-testid="exam-master-tab">
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        {/* Header & Primary Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("exam_master_title")} ({entries.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("exam_master_desc")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={handleDownloadTemplate}
              className="gap-1.5"
              data-testid="exam-download-template-btn"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t("exam_download_template_btn")}</span>
            </Button>
            {isAdmin && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="pillSecondary"
                  onClick={() => {
                    setImportFile(null);
                    setPreviewData(null);
                    setImportOpen(true);
                  }}
                  className="gap-1.5"
                  data-testid="exam-import-open-btn"
                >
                  <Upload className="h-3.5 w-3.5 text-primary" />
                  <span>{t("exam_import_btn")}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="pillPrimary"
                  onClick={openCreate}
                  className="gap-1.5"
                  data-testid="exam-add-course-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("exam_add_course_btn")}</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("exam_search_placeholder")}
              className="h-9 rounded-full ps-9 text-xs bg-white"
              data-testid="exam-master-search"
            />
          </div>

          <Select
            dir={dir}
            value={facultyFilter || "__all__"}
            onValueChange={(v) => setFacultyFilter(v === "__all__" ? "" : v)}
          >
            <SelectTrigger className="w-full sm:w-[190px] h-9 rounded-full text-xs">
              <SelectValue placeholder={t("exam_all_faculties")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t("exam_all_faculties")}</SelectItem>
              {faculties.map((fac) => (
                <SelectItem key={fac} value={fac}>
                  {fac}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            dir={dir}
            value={slotFilter || "__all__"}
            onValueChange={(v) => setSlotFilter(v === "__all__" ? "" : (v as ExamSlotTypeValue))}
          >
            <SelectTrigger className="w-full sm:w-[155px] h-9 rounded-full text-xs">
              <SelectValue placeholder={t("exam_all_slots")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t("exam_all_slots")}</SelectItem>
              <SelectItem value="REGULAR">{t("exam_slot_regular")}</SelectItem>
              <SelectItem value="TAARUDH">{t("exam_slot_taarudh")}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            dir={dir}
            value={dateFilter || "__all__"}
            onValueChange={(v) => setDateFilter(v === "__all__" ? "" : v)}
          >
            <SelectTrigger className="w-full sm:w-[160px] h-9 rounded-full text-xs tabular-nums">
              <SelectValue placeholder={t("exam_all_dates")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t("exam_all_dates")}</SelectItem>
              {dates.map((d) => (
                <SelectItem key={d} value={d}>
                  <span dir="ltr">{d}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isAdmin && facultyFilter && entries.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={() =>
                setBulkDeleteTarget({
                  type: "faculty",
                  faculty: facultyFilter,
                  count: entries.length,
                })
              }
              className="h-9 gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
              data-testid="exam-delete-faculty-btn"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {t("exam_delete_faculty_btn").replace("{faculty}", facultyFilter)}
              </span>
            </Button>
          )}

          {!facultyFilter && isAdmin && entries.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={() =>
                setBulkDeleteTarget({
                  type: "term",
                  count: entries.length,
                })
              }
              className="h-9 gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
              data-testid="exam-clear-term-btn"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t("exam_clear_term_btn")}</span>
            </Button>
          )}
        </div>

        {/* Table */}
        {isLoading && !fetched.data ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>{t("loading")}</span>
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t("exam_master_empty_title")}
            description={t("exam_master_empty_desc")}
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-start text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3.5 py-2.5 text-start">{t("exam_col_course")}</th>
                  <th className="px-3.5 py-2.5 text-start">{t("exam_col_faculty")}</th>
                  <th className="px-3.5 py-2.5 text-start">{t("exam_col_slot")}</th>
                  <th className="px-3.5 py-2.5 text-start">{t("exam_col_datetime")}</th>
                  <th className="px-3.5 py-2.5 text-start">{t("exam_col_location")}</th>
                  <th className="px-3.5 py-2.5 text-end">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 transition-colors"
                    data-testid={`exam-master-row-${entry.normalizedCourseCode}-${entry.slotType}`}
                  >
                    <td className="px-3.5 py-3 align-top">
                      <div className="font-bold text-slate-900" dir="ltr">
                        {entry.courseCode}
                      </div>
                      {(entry.courseNameEn || entry.courseNameAr) && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === "ar"
                            ? entry.courseNameAr || entry.courseNameEn
                            : entry.courseNameEn || entry.courseNameAr}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 align-top text-slate-600">
                      {entry.faculty || "—"}
                    </td>
                    <td className="px-3.5 py-3 align-top whitespace-nowrap">
                      <StatusBadge
                        tone={entry.slotType === "TAARUDH" ? "warning" : "info"}
                        label={
                          entry.slotType === "TAARUDH"
                            ? t("exam_slot_taarudh")
                            : t("exam_slot_regular")
                        }
                        className="text-[10px] py-0 px-1.5"
                      />
                    </td>
                    <td className="px-3.5 py-3 align-top whitespace-nowrap tabular-nums">
                      <div dir="ltr" className="font-semibold text-slate-900">
                        {entry.examDate}
                      </div>
                      <div dir="ltr" className="text-[11px] text-slate-500">
                        {entry.startTime}–{entry.endTime}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 align-top">
                      {entry.isOnline ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 border border-sky-200">
                          <Laptop className="h-3 w-3" />
                          <span>{t("sched_online_badge")}</span>
                        </span>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="text-slate-800">
                            {[entry.building, entry.room].filter(Boolean).join(" · ") || "—"}
                          </div>
                          {entry.zone && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700">
                              <MapPin className="h-2.5 w-2.5" />
                              <span>{lang === "ar" ? entry.zone.nameAr : entry.zone.nameEn}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 align-top text-end whitespace-nowrap">
                      {isAdmin && (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(entry)}
                            aria-label={t("edit")}
                            className="h-8 w-8 text-slate-500 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleting(entry)}
                            aria-label={t("delete")}
                            className="h-8 w-8 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dialog: Bulk Import Excel / CSV */}
      <Dialog open={importOpen} onOpenChange={(next) => !importing && setImportOpen(next)}>
        <DialogContent
          className="w-[calc(100vw-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl"
          data-testid="exam-import-dialog"
        >
          <DialogHeader className="text-start">
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              <span>{t("exam_import_dialog_title")}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t("exam_import_dialog_desc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-start">
            <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  {importFile ? importFile.name : t("exam_import_pick_file_label")}
                </p>
                <p className="text-[11px] text-slate-500">{t("exam_import_pick_file_hint")}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                  className="h-9 max-w-[230px] text-xs bg-white cursor-pointer"
                  data-testid="exam-import-file-input"
                />
              </div>
            </div>

            {previewLoading && (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>{t("loading")}</span>
              </div>
            )}

            {previewData && (
              <div className="space-y-3">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {[
                    {
                      label: t("exam_import_new"),
                      val: previewNewCount,
                      cls: "bg-emerald-50 text-emerald-900 border-emerald-200",
                    },
                    {
                      label: t("exam_import_updates"),
                      val: previewUpdateCount,
                      cls:
                        previewUpdateCount > 0
                          ? "bg-amber-50 text-amber-900 border-amber-200"
                          : "bg-slate-50 text-slate-600 border-slate-200",
                    },
                    {
                      label: t("exam_slot_regular"),
                      val: previewData.summary.regularCount,
                      cls: "bg-blue-50 text-blue-900 border-blue-200",
                    },
                    {
                      label: t("exam_slot_taarudh"),
                      val: previewData.summary.taarudhCount,
                      cls: "bg-amber-50 text-amber-900 border-amber-200",
                    },
                    {
                      label: t("sched_online_badge"),
                      val: previewData.summary.onlineCount,
                      cls: "bg-sky-50 text-sky-900 border-sky-200",
                    },
                    {
                      label: t("exam_import_errors"),
                      val: previewData.summary.errorCount,
                      cls:
                        previewData.summary.errorCount > 0
                          ? "bg-rose-50 text-rose-900 border-rose-200"
                          : "bg-slate-50 text-slate-600 border-slate-200",
                    },
                  ].map((s) => (
                    <div key={s.label} className={`rounded-xl border px-3 py-2 ${s.cls}`}>
                      <p className="text-[10px] font-medium opacity-80">{s.label}</p>
                      <p className="text-lg font-bold tabular-nums">{s.val}</p>
                    </div>
                  ))}
                </div>

                {/* Error Rows */}
                {previewData.errors.length > 0 && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 space-y-1.5 max-h-40 overflow-y-auto">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{t("exam_import_error_list_title")}</span>
                    </p>
                    {previewData.errors.map((er, i) => (
                      <p key={`${er.rowNumber}-${i}`} className="text-[11px] text-rose-800">
                        <strong className="tabular-nums">#{er.rowNumber}</strong>
                        {er.courseCode ? ` (${er.courseCode})` : ""}: {er.message}
                      </p>
                    ))}
                  </div>
                )}

                {/* Valid Rows Preview */}
                {previewData.validRows.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-60 overflow-y-auto">
                    <table className="w-full text-start text-[11px]">
                      <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-2.5 py-2 text-start">{t("exam_col_course")}</th>
                          <th className="px-2.5 py-2 text-start">{t("exam_col_faculty")}</th>
                          <th className="px-2.5 py-2 text-start">{t("exam_col_slot")}</th>
                          <th className="px-2.5 py-2 text-start">{t("exam_col_datetime")}</th>
                          <th className="px-2.5 py-2 text-start">{t("exam_col_location")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {previewData.validRows.slice(0, 50).map((r) => (
                          <tr key={`${r.normalizedCourseCode}-${r.slotType}`}>
                            <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                              <div className="flex items-center gap-1.5">
                                <span dir="ltr">{r.courseCode}</span>
                                <span
                                  className={
                                    r.action === "UPDATE"
                                      ? "rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800"
                                      : "rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800"
                                  }
                                >
                                  {r.action === "UPDATE"
                                    ? t("exam_import_badge_update")
                                    : t("exam_import_badge_new")}
                                </span>
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600">{r.faculty ?? "—"}</td>
                            <td className="px-2.5 py-1.5">{r.slotType}</td>
                            <td className="px-2.5 py-1.5 tabular-nums" dir="ltr">
                              {r.examDate} · {r.startTime}–{r.endTime}
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600">
                              {r.isOnline
                                ? t("sched_online_badge")
                                : [r.building, r.room].filter(Boolean).join(" · ") || "—"}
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

          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={importing}
              onClick={() => setImportOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="pillPrimary"
              disabled={importing || !previewData || previewData.validRows.length === 0}
              onClick={() => void handleConfirmImport()}
              className="gap-1.5"
              data-testid="exam-import-confirm-btn"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{confirmImportLabel}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Add / Edit Exam Master Entry */}
      <Dialog open={dialogOpen} onOpenChange={(next) => !saving && setDialogOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>
              {editing ? t("exam_edit_course_title") : t("exam_add_course_title")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3.5 text-start">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-code" className="text-xs">
                  {t("exam_course_code_label")} *
                </Label>
                <Input
                  id="ex-code"
                  dir="ltr"
                  value={form.courseCode}
                  onChange={(e) => setForm((p) => ({ ...p, courseCode: e.target.value }))}
                  placeholder="SHAR 203"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("exam_col_slot")}</Label>
                <Select
                  dir={dir}
                  value={form.slotType}
                  onValueChange={(v) => setForm((p) => ({ ...p, slotType: v as ExamSlotTypeValue }))}
                >
                  <SelectTrigger className="rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="REGULAR">{t("exam_slot_regular")}</SelectItem>
                    <SelectItem value="TAARUDH">{t("exam_slot_taarudh")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-name-en" className="text-xs">
                  {t("exam_course_name_en_label")}
                </Label>
                <Input
                  id="ex-name-en"
                  dir="ltr"
                  value={form.courseNameEn}
                  onChange={(e) => setForm((p) => ({ ...p, courseNameEn: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-name-ar" className="text-xs">
                  {t("exam_course_name_ar_label")}
                </Label>
                <Input
                  id="ex-name-ar"
                  dir="rtl"
                  value={form.courseNameAr}
                  onChange={(e) => setForm((p) => ({ ...p, courseNameAr: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ex-date" className="text-xs">
                  {t("exam_date_label")} *
                </Label>
                <Input
                  id="ex-date"
                  type="date"
                  dir="ltr"
                  value={form.examDate}
                  onChange={(e) => setForm((p) => ({ ...p, examDate: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-start" className="text-xs">
                  {t("sched_start_time")} *
                </Label>
                <Input
                  id="ex-start"
                  type="time"
                  dir="ltr"
                  value={form.startTime}
                  onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-end" className="text-xs">
                  {t("sched_end_time")} *
                </Label>
                <Input
                  id="ex-end"
                  type="time"
                  dir="ltr"
                  value={form.endTime}
                  onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-faculty" className="text-xs">
                  {t("exam_col_faculty")}
                </Label>
                <Input
                  id="ex-faculty"
                  value={form.faculty}
                  onChange={(e) => setForm((p) => ({ ...p, faculty: e.target.value }))}
                  placeholder="Shariah & Law"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("trans_select_zone")}</Label>
                <Select
                  dir={dir}
                  value={form.zoneId || "__auto__"}
                  onValueChange={(v) => setForm((p) => ({ ...p, zoneId: v === "__auto__" ? "" : v }))}
                >
                  <SelectTrigger className="rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto__">{t("exam_zone_auto")}</SelectItem>
                    {zones.map((z) => (
                      <SelectItem key={z.id} value={z.id}>
                        {lang === "ar" ? z.nameAr : z.nameEn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
              <Label htmlFor="ex-online" className="text-xs font-medium text-slate-800 cursor-pointer">
                {t("exam_is_online_label")}
              </Label>
              <Switch
                id="ex-online"
                checked={form.isOnline}
                onCheckedChange={(checked) => setForm((p) => ({ ...p, isOnline: checked }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-building" className="text-xs">
                  {t("sched_building")}
                </Label>
                <Input
                  id="ex-building"
                  value={form.building}
                  onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-room" className="text-xs">
                  {t("sched_room")}
                </Label>
                <Input
                  id="ex-room"
                  value={form.room}
                  onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ex-notes" className="text-xs">
                {t("trans_bus_notes_label")}
              </Label>
              <Textarea
                id="ex-notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" variant="pillPrimary" disabled={saving} className="gap-1.5">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && !saving && setDeleting(null)}
        title={t("exam_delete_title")}
        description={t("exam_delete_desc").replace("{code}", deleting?.courseCode ?? "")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={saving}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={Boolean(bulkDeleteTarget)}
        onOpenChange={(next) => !next && !bulkDeleting && setBulkDeleteTarget(null)}
        title={
          bulkDeleteTarget?.type === "faculty"
            ? t("exam_delete_faculty_title").replace("{faculty}", bulkDeleteTarget.faculty)
            : t("exam_clear_term_title")
        }
        description={
          bulkDeleteTarget?.type === "faculty"
            ? t("exam_delete_faculty_desc")
                .replace("{faculty}", bulkDeleteTarget.faculty)
                .replace("{count}", String(bulkDeleteTarget.count))
            : t("exam_clear_term_desc").replace(
                "{count}",
                String(bulkDeleteTarget?.count ?? 0),
              )
        }
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={bulkDeleting}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}
