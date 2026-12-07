"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import {
  computeUniqueTotalCredits,
  type ScheduleOverlap,
} from "@/lib/schedule/time";
import { downloadScheduleIcs } from "@/lib/schedule/ics";
import type {
  ScheduleEntryInput,
  ScheduleExceptionTypeValue,
  ScheduleSourceValue,
} from "@/lib/schedule/validation";
import type {
  AcademicTermDto,
  AcademicTermsListResponse,
  CampusDayOverrideDto,
  ManualEntryFormValues,
  MyScheduleResponse,
  ScheduleEntryDto,
  ScheduleEntryExceptionDto,
  StudentScheduleDto,
} from "./types";
import { dtoToUpsertEntry, getRiyadhNow, manualValuesToUpsertEntry } from "./utils";

export function useSchedulePage() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const authLoading = user === null;
  const isStudent = Boolean(user && user.role === "student");

  const [terms, setTerms] = useState<AcademicTermDto[]>([]);
  const [activeTerm, setActiveTerm] = useState<AcademicTermDto | null>(null);
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [currentTerm, setCurrentTerm] = useState<AcademicTermDto | null>(null);
  const [schedule, setSchedule] = useState<StudentScheduleDto | null>(null);
  const [overlaps, setOverlaps] = useState<ScheduleOverlap[]>([]);
  const [campusOverrides, setCampusOverrides] = useState<CampusDayOverrideDto[]>([]);
  const [exceptionBusy, setExceptionBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ScheduleEntryDto | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const fetchData = useCallback(
    async (termIdOverride?: string | null, opts: { silent?: boolean } = {}) => {
      if (!isStudent) {
        setLoading(false);
        return;
      }
      if (!opts.silent) setRefreshing(true);
      try {
        const [termsRes, schedRes] = await Promise.all([
          api.get<AcademicTermsListResponse>("/academic-terms"),
          api.get<MyScheduleResponse>(
            termIdOverride ? `/schedules/me?termId=${encodeURIComponent(termIdOverride)}` : "/schedules/me",
          ),
        ]);
        setTerms(termsRes.data.terms);
        setActiveTerm(termsRes.data.activeTerm);
        setCurrentTerm(schedRes.data.term);
        setSchedule(schedRes.data.schedule);
        setOverlaps(schedRes.data.overlaps ?? []);
        setCampusOverrides(schedRes.data.campusOverrides ?? []);
        if (termIdOverride === undefined && schedRes.data.term) {
          setSelectedTermId(schedRes.data.term.id);
        }
        setError(false);
        setErrorDetail(null);
      } catch (e) {
        setError(true);
        const detail = axios.isAxiosError(e)
          ? (e.response?.data as { detail?: string } | undefined)?.detail
          : undefined;
        setErrorDetail(detail ?? null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isStudent],
  );

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      if (!active) return;
      await fetchData(undefined, { silent: true });
    })();
    return () => {
      active = false;
    };
  }, [authLoading, fetchData]);

  const handleSelectTerm = useCallback(
    async (termId: string) => {
      setSelectedTermId(termId);
      await fetchData(termId);
    },
    [fetchData],
  );

  const persistSchedule = useCallback(
    async (payload: {
      entries: ScheduleEntryInput[];
      needsTransport: boolean;
      source: ScheduleSourceValue;
      sourceFileId: string | null;
      notes?: string | null;
    }) => {
      const targetTermId = selectedTermId ?? currentTerm?.id ?? activeTerm?.id ?? null;
      if (!targetTermId) {
        toast.error(t("sched_no_active_term_title"));
        return false;
      }

      setSaving(true);
      try {
        const res = await api.put<{
          term: AcademicTermDto;
          schedule: StudentScheduleDto;
          overlaps: ScheduleOverlap[];
          campusOverrides?: CampusDayOverrideDto[];
        }>("/schedules/me", {
          termId: targetTermId,
          needsTransport: payload.needsTransport,
          source: payload.source,
          sourceFileId: payload.sourceFileId,
          notes: payload.notes ?? schedule?.notes ?? null,
          entries: payload.entries,
        });
        setCurrentTerm(res.data.term);
        setSchedule(res.data.schedule);
        setOverlaps(res.data.overlaps ?? []);
        if (res.data.campusOverrides) {
          setCampusOverrides(res.data.campusOverrides);
        }
        return true;
      } catch (e) {
        toast.error(
          formatApiError(
            axios.isAxiosError(e)
              ? (e.response?.data as { detail?: string } | undefined)?.detail
              : undefined,
          ),
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [activeTerm, currentTerm, schedule, selectedTermId, t],
  );

  const handleToggleTransport = useCallback(
    async (nextNeedsTransport: boolean) => {
      const existingEntries = (schedule?.entries ?? []).map(dtoToUpsertEntry);
      const ok = await persistSchedule({
        entries: existingEntries,
        needsTransport: nextNeedsTransport,
        source: schedule?.source ?? "MANUAL",
        sourceFileId: schedule?.sourceFileId ?? null,
      });
      if (ok) {
        toast.success(
          nextNeedsTransport ? t("sched_transport_enabled_toast") : t("sched_transport_disabled_toast"),
        );
      }
    },
    [persistSchedule, schedule, t],
  );

  const handleSaveManualEntry = useCallback(
    async (values: ManualEntryFormValues, editId?: string | null) => {
      const newEntry = manualValuesToUpsertEntry(values);
      const currentEntries = schedule?.entries ?? [];
      const nextEntries: ScheduleEntryInput[] = editId
        ? currentEntries.map((e) => (e.id === editId ? newEntry : dtoToUpsertEntry(e)))
        : [...currentEntries.map(dtoToUpsertEntry), newEntry];

      const ok = await persistSchedule({
        entries: nextEntries,
        needsTransport: schedule?.needsTransport ?? true,
        source: schedule?.source ?? "MANUAL",
        sourceFileId: schedule?.sourceFileId ?? null,
      });
      if (ok) {
        toast.success(editId ? t("sched_class_updated") : t("sched_class_added"));
        setManualOpen(false);
        setEditingEntry(null);
      }
      return ok;
    },
    [persistSchedule, schedule, t],
  );

  const handleDeleteEntry = useCallback(
    async (entryId: string) => {
      const nextEntries = (schedule?.entries ?? [])
        .filter((e) => e.id !== entryId)
        .map(dtoToUpsertEntry);

      const ok = await persistSchedule({
        entries: nextEntries,
        needsTransport: schedule?.needsTransport ?? true,
        source: schedule?.source ?? "MANUAL",
        sourceFileId: schedule?.sourceFileId ?? null,
      });
      if (ok) {
        toast.success(t("sched_class_deleted"));
        setManualOpen(false);
        setEditingEntry(null);
      }
      return ok;
    },
    [persistSchedule, schedule, t],
  );

  const handleSaveImport = useCallback(
    async (params: {
      entries: ScheduleEntryInput[];
      source: ScheduleSourceValue;
      pdfFile: File | null;
    }) => {
      let sourceFileId: string | null = null;
      if (params.pdfFile) {
        try {
          const fd = new FormData();
          fd.append("file", params.pdfFile, params.pdfFile.name || "schedule.pdf");
          fd.append("kind", "schedule");
          const uploadRes = await api.post<{ id: string }>("/files/upload", fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          sourceFileId = uploadRes.data.id;
        } catch {
          toast.warning(t("sched_pdf_archive_upload_failed"));
          sourceFileId = null;
        }
      }

      const ok = await persistSchedule({
        entries: params.entries,
        needsTransport: schedule?.needsTransport ?? true,
        source: params.source,
        sourceFileId,
      });
      if (ok) {
        toast.success(t("sched_import_saved"));
        setImportOpen(false);
      }
      return ok;
    },
    [persistSchedule, schedule?.needsTransport, t],
  );

  const handleClearSchedule = useCallback(async () => {
    const targetTermId = selectedTermId ?? currentTerm?.id ?? activeTerm?.id ?? null;
    if (!targetTermId) return;
    setSaving(true);
    try {
      await api.delete(`/schedules/me?termId=${encodeURIComponent(targetTermId)}`);
      setSchedule(null);
      setOverlaps([]);
      setClearConfirmOpen(false);
      toast.success(t("sched_cleared_toast"));
    } catch (e) {
      toast.error(
        formatApiError(
          axios.isAxiosError(e)
            ? (e.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSaving(false);
    }
  }, [activeTerm?.id, currentTerm?.id, selectedTermId, t]);

  const handleAddException = useCallback(
    async (params: {
      entryId: string;
      date: string;
      type: ScheduleExceptionTypeValue;
      reason?: string | null;
    }) => {
      setExceptionBusy(true);
      try {
        const res = await api.post<{ exception: ScheduleEntryExceptionDto }>(
          "/schedules/me/exceptions",
          {
            entryId: params.entryId,
            date: params.date,
            type: params.type,
            reason: params.reason?.trim() || null,
          },
        );
        const created = res.data.exception;
        setSchedule((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            entries: prev.entries.map((entry) => {
              if (entry.id !== params.entryId) return entry;
              const remaining = (entry.exceptions ?? []).filter(
                (ex) => ex.id !== created.id && ex.date !== created.date,
              );
              const nextExceptions = [...remaining, created].sort((a, b) =>
                a.date.localeCompare(b.date),
              );
              return { ...entry, exceptions: nextExceptions };
            }),
          };
        });
        setEditingEntry((prev) => {
          if (!prev || prev.id !== params.entryId) return prev;
          const remaining = (prev.exceptions ?? []).filter(
            (ex) => ex.id !== created.id && ex.date !== created.date,
          );
          const nextExceptions = [...remaining, created].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
          return { ...prev, exceptions: nextExceptions };
        });
        toast.success(t("sched_ex_added_toast"));
        return true;
      } catch (e) {
        toast.error(
          formatApiError(
            axios.isAxiosError(e)
              ? (e.response?.data as { detail?: string } | undefined)?.detail
              : undefined,
          ),
        );
        return false;
      } finally {
        setExceptionBusy(false);
      }
    },
    [t],
  );

  const handleDeleteException = useCallback(
    async (exceptionId: string, entryId: string) => {
      setExceptionBusy(true);
      try {
        await api.delete(`/schedules/me/exceptions/${encodeURIComponent(exceptionId)}`);
        setSchedule((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            entries: prev.entries.map((entry) =>
              entry.id === entryId
                ? {
                    ...entry,
                    exceptions: (entry.exceptions ?? []).filter((ex) => ex.id !== exceptionId),
                  }
                : entry,
            ),
          };
        });
        setEditingEntry((prev) =>
          prev && prev.id === entryId
            ? {
                ...prev,
                exceptions: (prev.exceptions ?? []).filter((ex) => ex.id !== exceptionId),
              }
            : prev,
        );
        toast.success(t("sched_ex_deleted_toast"));
        return true;
      } catch (e) {
        toast.error(
          formatApiError(
            axios.isAxiosError(e)
              ? (e.response?.data as { detail?: string } | undefined)?.detail
              : undefined,
          ),
        );
        return false;
      } finally {
        setExceptionBusy(false);
      }
    },
    [t],
  );

  const handleExportIcs = useCallback(() => {
    const entries = schedule?.entries ?? [];
    if (entries.length === 0) return;
    const term = currentTerm ?? schedule?.term ?? activeTerm;
    downloadScheduleIcs({
      termName: lang === "ar" ? term?.nameAr ?? term?.nameEn : term?.nameEn ?? term?.nameAr,
      termCode: term?.code,
      termStartDate: term?.startDate,
      termEndDate: term?.endDate,
      entries,
      reminderMinutes: 15,
    });
    toast.success(t("sched_ics_downloaded"));
  }, [activeTerm, currentTerm, lang, schedule, t]);

  const metrics = useMemo(() => {
    const entries = schedule?.entries ?? [];
    const riyadhNow = getRiyadhNow();
    const todayEntries = entries
      .filter((e) => e.dayOfWeek === riyadhNow.dayOfWeek)
      .sort((a, b) => a.startMinute - b.startMinute);

    const uniqueCourses = new Set(
      entries.map((e) => e.crn || e.courseCode || e.courseName),
    ).size;

    const totalCredits =
      schedule?.totalCredits ?? computeUniqueTotalCredits(entries) ?? 0;

    const todayEarliest = todayEntries.length > 0 ? todayEntries[0].startTime : null;
    const todayLatest =
      todayEntries.length > 0
        ? todayEntries.reduce((max, cur) => (cur.endMinute > max.endMinute ? cur : max)).endTime
        : null;

    return {
      sessionCount: entries.length,
      courseCount: uniqueCourses,
      totalCredits,
      todayDayOfWeek: riyadhNow.dayOfWeek,
      todayClassCount: todayEntries.length,
      todayEarliest,
      todayLatest,
    };
  }, [schedule]);

  return {
    t,
    lang,
    dir,
    user,
    authLoading,
    isStudent,
    terms,
    activeTerm,
    selectedTermId,
    currentTerm,
    schedule,
    overlaps,
    campusOverrides,
    exceptionBusy,
    metrics,
    loading,
    refreshing,
    saving,
    error,
    errorDetail,
    importOpen,
    setImportOpen,
    manualOpen,
    setManualOpen,
    editingEntry,
    setEditingEntry,
    clearConfirmOpen,
    setClearConfirmOpen,
    reload: () => fetchData(selectedTermId),
    handleSelectTerm,
    handleToggleTransport,
    handleSaveManualEntry,
    handleDeleteEntry,
    handleSaveImport,
    handleClearSchedule,
    handleAddException,
    handleDeleteException,
    handleExportIcs,
  };
}
