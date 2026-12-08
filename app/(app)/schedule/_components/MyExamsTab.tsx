"use client";

import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bus,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  GraduationCap,
  Laptop,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  getRiyadhTodayIsoDate,
  parseTime24hToMinute,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import type { ResolvedStudentExamItem } from "@/lib/schedule/exam-engine";
import type { StudentExamScheduleResponse } from "@/lib/server/exams";
import type { IcsExamEntry } from "@/lib/schedule/ics";
import { Alert } from "@/components/ui/alert";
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
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { DAY_LABEL_KEYS } from "../_lib/utils";
import { ExamCalendarExportDialog } from "./ExamCalendarExportDialog";

interface MyExamsTabProps {
  termId: string | null;
  termCode?: string | null;
  termName?: string | null;
  onStatsUpdated?: (stats: StudentExamScheduleResponse["stats"]) => void;
}

type OverrideChoiceMode = "RESET_OFFICIAL" | "USE_TAARUDH_MASTER" | "CUSTOM_DATE" | "NO_EXAM";

interface OverrideDialogState {
  mode: OverrideChoiceMode;
  isExtraCourse: boolean;
  editingItem: ResolvedStudentExamItem | null;
  courseCode: string;
  courseName: string;
  examDate: string;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  building: string;
  room: string;
  notes: string;
}

const EMPTY_OVERRIDE_DIALOG: OverrideDialogState = {
  mode: "CUSTOM_DATE",
  isExtraCourse: true,
  editingItem: null,
  courseCode: "",
  courseName: "",
  examDate: "",
  startTime: "09:00",
  endTime: "11:00",
  isOnline: false,
  building: "",
  room: "",
  notes: "",
};

const JS_DOW_TO_SCHEDULE_DAY: ScheduleDayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

function diffCalendarDays(todayIso: string, targetIso: string): number {
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const [ey, em, ed] = targetIso.split("-").map(Number);
  const tUtc = Date.UTC(ty, tm - 1, td);
  const eUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((eUtc - tUtc) / 86_400_000);
}

function getIsoWeekdayKey(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return DAY_LABEL_KEYS[JS_DOW_TO_SCHEDULE_DAY[dow]].full;
}

export function MyExamsTab({
  termId,
  termCode,
  termName,
  onStatsUpdated,
}: MyExamsTabProps) {
  const { t, lang } = useI18n();
  const [reloadNonce, setReloadNonce] = useState(0);
  const [fetched, setFetched] = useState<{
    key: string;
    data: StudentExamScheduleResponse | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const [quickBusyCode, setQuickBusyCode] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<OverrideDialogState>(EMPTY_OVERRIDE_DIALOG);
  const [saving, setSaving] = useState(false);
  const [calDialogOpen, setCalDialogOpen] = useState(false);

  const requestKey = `${termId ?? ""}|${reloadNonce}`;
  const loading = fetched.key !== requestKey;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const qs = termId ? `?termId=${encodeURIComponent(termId)}` : "";
        const { data } = await api.get<StudentExamScheduleResponse>(`/exams/me${qs}`);
        if (active) {
          setFetched({ key: requestKey, data, error: null });
          onStatsUpdated?.(data.stats);
        }
      } catch (err) {
        if (active) {
          const detail = axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined;
          setFetched({ key: requestKey, data: null, error: formatApiError(detail) });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [requestKey, termId, onStatsUpdated]);

  const data = fetched.data;
  const todayIso = getRiyadhTodayIsoDate();

  const { scheduledExams, unscheduledExams, noExamCourses, conflictExams, icsEntries } = useMemo(() => {
    const exams = data?.exams ?? [];
    const scheduled = exams.filter(
      (e) =>
        e.source === "MASTER_AUTO" ||
        e.source === "USE_TAARUDH_MASTER" ||
        e.source === "CUSTOM_DATE",
    );
    const unscheduled = exams.filter((e) => e.source === "UNSCHEDULED");
    const noExam = exams.filter((e) => e.source === "NO_EXAM");
    const conflicts = scheduled.filter((e) => e.hasConflict);
    const ics: IcsExamEntry[] = scheduled
      .filter((e) => Boolean(e.examDate && e.startMinute !== null && e.endMinute !== null))
      .map((e) => ({
        courseCode: e.courseCode,
        normalizedCourseCode: e.normalizedCourseCode,
        courseName:
          lang === "ar"
            ? e.courseNameAr || e.courseName || e.courseNameEn || e.courseCode
            : e.courseNameEn || e.courseName || e.courseNameAr || e.courseCode,
        examDate: e.examDate!,
        startMinute: e.startMinute!,
        endMinute: e.endMinute!,
        building: e.building,
        room: e.room,
        isOnline: e.isOnline,
        slotType: e.slotType,
        faculty: e.faculty,
        notes: e.notes,
      }));
    return {
      scheduledExams: scheduled,
      unscheduledExams: unscheduled,
      noExamCourses: noExam,
      conflictExams: conflicts,
      icsEntries: ics,
    };
  }, [data, lang]);

  const reload = () => setReloadNonce((n) => n + 1);

  const openEditDialog = (
    item: ResolvedStudentExamItem,
    forcedMode?: OverrideChoiceMode,
  ) => {
    const defaultMode: OverrideChoiceMode =
      forcedMode ??
      (item.source === "USE_TAARUDH_MASTER"
        ? "USE_TAARUDH_MASTER"
        : item.source === "NO_EXAM"
          ? "NO_EXAM"
          : "CUSTOM_DATE");
    setForm({
      mode: defaultMode,
      isExtraCourse: false,
      editingItem: item,
      courseCode: item.courseCode,
      courseName: item.courseName,
      examDate: item.examDate ?? todayIso,
      startTime: item.startTime ?? "09:00",
      endTime: item.endTime ?? "11:00",
      isOnline: item.isOnline,
      building: item.building ?? "",
      room: item.room ?? "",
      notes: item.notes ?? "",
    });
    setDialogOpen(true);
  };

  const openAddExtraDialog = () => {
    setForm({
      ...EMPTY_OVERRIDE_DIALOG,
      examDate: todayIso,
    });
    setDialogOpen(true);
  };

  const handleQuickMoveToTaarudh = async (item: ResolvedStudentExamItem) => {
    if (!item.taarudhOption) return;
    setQuickBusyCode(item.normalizedCourseCode);
    try {
      await api.put("/exams/me/overrides", {
        termId: termId ?? undefined,
        courseCode: item.courseCode,
        courseName: item.courseName,
        mode: "USE_TAARUDH_MASTER",
        masterEntryId: item.taarudhOption.masterEntryId,
      });
      toast.success(t("my_exams_moved_taarudh_toast"));
      reload();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setQuickBusyCode(null);
    }
  };

  const handleQuickMarkNoExam = async (item: ResolvedStudentExamItem) => {
    setQuickBusyCode(item.normalizedCourseCode);
    try {
      await api.put("/exams/me/overrides", {
        termId: termId ?? undefined,
        courseCode: item.courseCode,
        courseName: item.courseName,
        mode: "NO_EXAM",
      });
      toast.success(t("my_exams_override_saved_toast"));
      reload();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setQuickBusyCode(null);
    }
  };

  const handleSaveDialog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (form.mode === "RESET_OFFICIAL") {
        if (form.editingItem?.overrideId) {
          await api.delete(`/exams/me/overrides/${encodeURIComponent(form.editingItem.overrideId)}`);
          toast.success(t("my_exams_reset_official_toast"));
        }
      } else if (form.mode === "USE_TAARUDH_MASTER") {
        if (!form.editingItem?.taarudhOption) return;
        await api.put("/exams/me/overrides", {
          termId: termId ?? undefined,
          courseCode: form.courseCode.trim(),
          courseName: form.courseName.trim() || null,
          mode: "USE_TAARUDH_MASTER",
          masterEntryId: form.editingItem.taarudhOption.masterEntryId,
          notes: form.notes.trim() || null,
        });
        toast.success(t("my_exams_moved_taarudh_toast"));
      } else if (form.mode === "NO_EXAM") {
        await api.put("/exams/me/overrides", {
          termId: termId ?? undefined,
          courseCode: form.courseCode.trim(),
          courseName: form.courseName.trim() || null,
          mode: "NO_EXAM",
          notes: form.notes.trim() || null,
        });
        toast.success(t("my_exams_override_saved_toast"));
      } else {
        const startMinute = parseTime24hToMinute(form.startTime);
        const endMinute = parseTime24hToMinute(form.endTime);
        await api.put("/exams/me/overrides", {
          termId: termId ?? undefined,
          courseCode: form.courseCode.trim(),
          courseName: form.courseName.trim() || null,
          mode: "CUSTOM_DATE",
          examDate: form.examDate,
          startMinute,
          endMinute,
          isOnline: form.isOnline,
          building: form.isOnline ? null : form.building.trim() || null,
          room: form.isOnline ? null : form.room.trim() || null,
          notes: form.notes.trim() || null,
        });
        toast.success(t("my_exams_override_saved_toast"));
      }
      setDialogOpen(false);
      reload();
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

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-[20px] border border-border bg-white py-14 text-xs text-slate-500 shadow-card">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        <span>{t("loading")}</span>
      </div>
    );
  }

  if (fetched.error && !data) {
    return (
      <ErrorState
        title={t("my_exams_load_error_title")}
        message={fetched.error}
        onRetry={reload}
      />
    );
  }

  const stats = data?.stats;

  const renderCountdownBadge = (examDate: string) => {
    const delta = diffCalendarDays(todayIso, examDate);
    if (delta === 0) {
      return <StatusBadge tone="destructive" label={t("my_exams_countdown_today")} className="text-[10px] py-0 px-2" />;
    }
    if (delta === 1) {
      return <StatusBadge tone="warning" label={t("my_exams_countdown_tomorrow")} className="text-[10px] py-0 px-2" />;
    }
    if (delta > 1) {
      return (
        <StatusBadge
          tone="info"
          label={t("my_exams_countdown_days").replace("{days}", String(delta))}
          className="text-[10px] py-0 px-2"
        />
      );
    }
    return <StatusBadge tone="neutral" label={t("my_exams_countdown_completed")} className="text-[10px] py-0 px-2" />;
  };

  return (
    <div className="space-y-5" data-testid="my-exams-tab">
      {/* 1. Summary Strip (5 compact cards) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          {
            label: t("my_exams_stat_total"),
            value: stats?.totalCourses ?? 0,
            accent: "text-slate-900",
            bg: "bg-white border-border",
          },
          {
            label: t("my_exams_stat_in_person"),
            value: stats?.inPersonCount ?? 0,
            accent: "text-primary",
            bg: "bg-white border-border",
          },
          {
            label: t("my_exams_stat_online"),
            value: stats?.onlineCount ?? 0,
            accent: "text-sky-700",
            bg: "bg-white border-border",
          },
          {
            label: t("my_exams_stat_unscheduled"),
            value: stats?.unscheduledCount ?? 0,
            accent: (stats?.unscheduledCount ?? 0) > 0 ? "text-amber-700" : "text-slate-900",
            bg: "bg-white border-border",
          },
          {
            label: t("my_exams_stat_conflicts"),
            value: stats?.conflictCount ?? 0,
            accent: (stats?.conflictCount ?? 0) > 0 ? "text-rose-700" : "text-emerald-700",
            bg:
              (stats?.conflictCount ?? 0) > 0
                ? "bg-rose-50/70 border-rose-200"
                : "bg-white border-border",
          },
        ].map((card) => (
          <div
            key={card.label}
            className={cn(
              "rounded-[18px] border px-4 py-3.5 shadow-card text-start",
              card.bg,
            )}
          >
            <p className="text-[11px] font-medium text-slate-500">{card.label}</p>
            <p className={cn("mt-1 text-2xl font-bold tabular-nums", card.accent)}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* 2. Prominent Ta'arudh Conflict Resolver Banner */}
      {conflictExams.length > 0 && (
        <Alert variant="destructive" size="slim" data-testid="my-exams-conflict-banner">
          <AlertTriangle className="h-4 w-4" />
          <div className="space-y-2.5 text-start w-full">
            <div>
              <p className="text-xs font-bold">
                {t("my_exams_conflict_banner_title").replace(
                  "{count}",
                  String(conflictExams.length),
                )}
              </p>
              <p className="mt-0.5 text-[11px] opacity-90">
                {t("my_exams_conflict_banner_desc")}
              </p>
            </div>

            <div className="space-y-2">
              {conflictExams.map((item) => {
                const busy = quickBusyCode === item.normalizedCourseCode;
                return (
                  <div
                    key={item.normalizedCourseCode}
                    className="flex flex-col gap-2 rounded-xl bg-white/90 p-3 text-slate-900 sm:flex-row sm:items-center sm:justify-between"
                    data-testid={`conflict-resolver-${item.normalizedCourseCode}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span dir="ltr" className="font-mono font-bold text-rose-700">
                          {item.courseCode}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {lang === "ar"
                            ? item.courseNameAr || item.courseName
                            : item.courseNameEn || item.courseName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        <span dir="ltr" className="inline-block">
                          {item.examDate} · {item.startTime}–{item.endTime}
                        </span>
                        {item.conflictingCourseCodes.length > 0 && (
                          <span>
                            {" · "}
                            {t("my_exams_conflicts_with")}{" "}
                            <strong dir="ltr">{item.conflictingCourseCodes.join(", ")}</strong>
                          </span>
                        )}
                      </p>
                      {item.taarudhOption && (
                        <p className="text-[11px] text-emerald-700 font-medium tabular-nums">
                          {t("my_exams_taarudh_available")}:{" "}
                          <span dir="ltr" className="inline-block">
                            {item.taarudhOption.examDate} {item.taarudhOption.startTime}–
                            {item.taarudhOption.endTime}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.taarudhOption && (
                        <Button
                          type="button"
                          size="sm"
                          variant="pillPrimary"
                          disabled={busy}
                          onClick={() => void handleQuickMoveToTaarudh(item)}
                          className="h-8 gap-1.5 text-xs"
                          data-testid={`move-taarudh-btn-${item.normalizedCourseCode}`}
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>{t("my_exams_move_taarudh_btn")}</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="pillSecondary"
                        disabled={busy}
                        onClick={() => openEditDialog(item, "CUSTOM_DATE")}
                        className="h-8 text-xs"
                      >
                        {t("my_exams_set_custom_btn")}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Alert>
      )}

      {/* 3. Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-start">
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {t("my_exams_section_title")}
          </h2>
          <p className="text-xs text-slate-500">{t("my_exams_section_desc")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="pillPrimary"
            disabled={icsEntries.length === 0}
            onClick={() => setCalDialogOpen(true)}
            className="gap-1.5"
            data-testid="my-exams-add-to-calendar-btn"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>{t("my_exams_add_to_calendar_btn")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="pillSecondary"
            onClick={openAddExtraDialog}
            className="gap-1.5"
            data-testid="my-exams-add-extra-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("my_exams_add_extra_btn")}</span>
          </Button>
          <Button
            type="button"
            size="icon"
            variant="pillSecondary"
            shape="pill"
            onClick={reload}
            title={t("dash_refresh")}
            aria-label={t("dash_refresh")}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* 4. Scheduled Exams List */}
      {scheduledExams.length === 0 && unscheduledExams.length === 0 && noExamCourses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={t("my_exams_empty_title")}
          description={t("my_exams_empty_desc")}
          action={
            <Button type="button" variant="pillPrimary" onClick={openAddExtraDialog} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>{t("my_exams_add_extra_btn")}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {scheduledExams.length > 0 && (
            <div className="space-y-2.5">
              {scheduledExams.map((item) => {
                const displayName =
                  lang === "ar"
                    ? item.courseNameAr || item.courseName || item.courseNameEn
                    : item.courseNameEn || item.courseName || item.courseNameAr;
                const locText = [item.building, item.room].filter(Boolean).join(" · ");
                const zoneLabel =
                  lang === "ar"
                    ? item.zoneNameAr || item.zoneNameEn
                    : item.zoneNameEn || item.zoneNameAr;

                return (
                  <div
                    key={item.normalizedCourseCode}
                    className={cn(
                      "rounded-[20px] border bg-white p-4 shadow-card transition-colors text-start",
                      item.hasConflict ? "border-rose-300 bg-rose-50/20" : "border-border",
                    )}
                    data-testid={`my-exam-card-${item.normalizedCourseCode}`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            dir="ltr"
                            className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900"
                          >
                            {item.courseCode}
                          </span>
                          {item.examDate && renderCountdownBadge(item.examDate)}
                          {item.source === "USE_TAARUDH_MASTER" && (
                            <StatusBadge
                              tone="warning"
                              label={t("exam_slot_taarudh")}
                              className="text-[10px] py-0 px-2"
                            />
                          )}
                          {item.source === "CUSTOM_DATE" && (
                            <StatusBadge
                              tone="neutral"
                              label={t("my_exams_badge_custom")}
                              className="text-[10px] py-0 px-2"
                            />
                          )}
                          {item.hasConflict && (
                            <StatusBadge
                              tone="destructive"
                              label={t("my_exams_badge_conflict")}
                              className="text-[10px] py-0 px-2"
                            />
                          )}
                        </div>

                        <p className="text-sm font-bold text-slate-900">{displayName}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                          {item.examDate && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span>{t(getIsoWeekdayKey(item.examDate))}</span>
                              <span>·</span>
                              <span dir="ltr">{item.examDate}</span>
                            </span>
                          )}
                          {item.startTime && item.endTime && (
                            <span dir="ltr" className="inline-flex items-center gap-1 font-semibold text-slate-800">
                              <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                              {item.startTime}–{item.endTime}
                            </span>
                          )}
                          {item.isOnline ? (
                            <span className="inline-flex items-center gap-1 text-sky-700 font-semibold">
                              <Laptop className="h-3.5 w-3.5 shrink-0" />
                              {t("sched_online_badge")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span>{locText || zoneLabel || t("my_exams_location_tba")}</span>
                            </span>
                          )}
                        </div>

                        {/* Dorm Bus Recommendation Pill */}
                        {!item.isOnline &&
                          data?.needsTransport &&
                          item.recommendedOutboundTime &&
                          item.recommendedReturnTime && (
                            <div className="pt-0.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-900 tabular-nums">
                                <Bus className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span>
                                  {item.stayOnCampusBetweenSessions
                                    ? t("my_exams_bus_two_sessions")
                                        .replace("{out}", item.recommendedOutboundTime)
                                        .replace("{ret}", item.recommendedReturnTime)
                                    : t("my_exams_bus_single_session")
                                        .replace("{out}", item.recommendedOutboundTime)
                                        .replace("{ret}", item.recommendedReturnTime)}
                                </span>
                              </span>
                            </div>
                          )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="pillSecondary"
                          onClick={() => openEditDialog(item)}
                          className="h-8 gap-1.5 text-xs"
                          data-testid={`edit-exam-${item.normalizedCourseCode}`}
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{t("my_exams_edit_override_btn")}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. Needs Exam Date (UNSCHEDULED) */}
          {unscheduledExams.length > 0 && (
            <section className="rounded-[20px] border border-amber-200/80 bg-amber-50/40 p-4 sm:p-5 space-y-3 text-start">
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  {t("my_exams_unscheduled_title")} ({unscheduledExams.length})
                </h3>
                <p className="text-xs text-amber-900/80">{t("my_exams_unscheduled_desc")}</p>
              </div>
              <div className="space-y-2">
                {unscheduledExams.map((item) => {
                  const busy = quickBusyCode === item.normalizedCourseCode;
                  return (
                    <div
                      key={item.normalizedCourseCode}
                      className="flex flex-col gap-2 rounded-2xl border border-amber-200/70 bg-white px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-xs font-bold text-slate-900">
                            {item.courseCode}
                          </span>
                          <span className="text-xs font-semibold text-slate-800 truncate">
                            {item.courseName}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="pillPrimary"
                          disabled={busy}
                          onClick={() => openEditDialog(item, "CUSTOM_DATE")}
                          className="h-8 text-xs"
                        >
                          {t("my_exams_set_custom_btn")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="pillSecondary"
                          disabled={busy}
                          onClick={() => void handleQuickMarkNoExam(item)}
                          className="h-8 text-xs"
                        >
                          {t("my_exams_mark_no_exam_btn")}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 6. No Final Exam (NO_EXAM) */}
          {noExamCourses.length > 0 && (
            <section className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3 text-start">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {t("my_exams_no_exam_title")} ({noExamCourses.length})
                </h3>
                <p className="text-xs text-slate-500">{t("my_exams_no_exam_desc")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {noExamCourses.map((item) => (
                  <div
                    key={item.normalizedCourseCode}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span dir="ltr" className="font-mono font-bold text-slate-800">
                      {item.courseCode}
                    </span>
                    <span className="text-slate-600">{item.courseName}</span>
                    <button
                      type="button"
                      onClick={() => openEditDialog(item)}
                      className="text-primary hover:underline font-semibold"
                    >
                      {t("edit")}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ─── Edit / Override / Add Extra Exam Dialog ─────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={(next) => !saving && setDialogOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>
              {form.isExtraCourse
                ? t("my_exams_add_extra_btn")
                : t("my_exams_override_dialog_title")}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {form.isExtraCourse
                ? t("my_exams_add_extra_desc")
                : `${form.courseCode} — ${form.courseName}`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDialog} className="space-y-4 text-start">
            {form.isExtraCourse ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("exam_course_code_label")} *</Label>
                  <Input
                    dir="ltr"
                    value={form.courseCode}
                    onChange={(e) => setForm((p) => ({ ...p, courseCode: e.target.value }))}
                    placeholder="COE 202"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("sched_course_name")}</Label>
                  <Input
                    value={form.courseName}
                    onChange={(e) => setForm((p) => ({ ...p, courseName: e.target.value }))}
                  />
                </div>
              </div>
            ) : (
              /* Mode Selection Cards */
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  {t("my_exams_override_mode_label")}
                </Label>
                <div className="grid grid-cols-1 gap-2">
                  {form.editingItem?.overrideId && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, mode: "RESET_OFFICIAL" }))}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-3 text-start text-xs transition-colors",
                        form.mode === "RESET_OFFICIAL"
                          ? "border-primary bg-blue-50/70 text-blue-950 font-semibold"
                          : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      <RotateCcw className="h-4 w-4 text-primary shrink-0" />
                      <div>
                        <p>{t("my_exams_mode_official_reset")}</p>
                        <p className="text-[11px] font-normal text-slate-500">
                          {t("my_exams_mode_official_reset_desc")}
                        </p>
                      </div>
                    </button>
                  )}

                  {form.editingItem?.taarudhOption && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, mode: "USE_TAARUDH_MASTER" }))}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-3 text-start text-xs transition-colors",
                        form.mode === "USE_TAARUDH_MASTER"
                          ? "border-primary bg-blue-50/70 text-blue-950 font-semibold"
                          : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <p>{t("my_exams_mode_taarudh")}</p>
                        <p dir="ltr" className="text-[11px] font-normal text-slate-600 tabular-nums">
                          {form.editingItem.taarudhOption.examDate}{" "}
                          {form.editingItem.taarudhOption.startTime}–
                          {form.editingItem.taarudhOption.endTime}
                        </p>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, mode: "CUSTOM_DATE" }))}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-3 text-start text-xs transition-colors",
                      form.mode === "CUSTOM_DATE"
                        ? "border-primary bg-blue-50/70 text-blue-950 font-semibold"
                        : "border-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <CalendarDays className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <p>{t("my_exams_mode_custom")}</p>
                      <p className="text-[11px] font-normal text-slate-500">
                        {t("my_exams_mode_custom_desc")}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, mode: "NO_EXAM" }))}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-3 text-start text-xs transition-colors",
                      form.mode === "NO_EXAM"
                        ? "border-primary bg-blue-50/70 text-blue-950 font-semibold"
                        : "border-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <GraduationCap className="h-4 w-4 text-slate-500 shrink-0" />
                    <div>
                      <p>{t("my_exams_mode_no_exam")}</p>
                      <p className="text-[11px] font-normal text-slate-500">
                        {t("my_exams_mode_no_exam_desc")}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Custom Date Fields */}
            {form.mode === "CUSTOM_DATE" && (
              <div className="space-y-3 border-t border-slate-100 pt-3">
                {/* 1-Click Official UoH Exam Session Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: "s1",
                        labelKey: "my_exams_preset_session_1",
                        start: "09:00",
                        end: "11:00",
                      },
                      {
                        id: "s2",
                        labelKey: "my_exams_preset_session_2",
                        start: "13:00",
                        end: "15:00",
                      },
                    ] as const
                  ).map((preset) => {
                    const active = form.startTime === preset.start && form.endTime === preset.end;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            startTime: preset.start,
                            endTime: preset.end,
                          }))
                        }
                        className={cn(
                          "h-7 rounded-full border px-3 text-[11px] font-semibold transition-colors tabular-nums",
                          active
                            ? "border-primary bg-blue-50 text-primary"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
                        )}
                        data-testid={`my-exam-preset-${preset.id}`}
                      >
                        {t(preset.labelKey)}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("exam_date_label")} *</Label>
                    <Input
                      type="date"
                      dir="ltr"
                      value={form.examDate}
                      onChange={(e) => setForm((p) => ({ ...p, examDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("sched_start_time")} *</Label>
                    <Input
                      type="time"
                      dir="ltr"
                      value={form.startTime}
                      onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("sched_end_time")} *</Label>
                    <Input
                      type="time"
                      dir="ltr"
                      value={form.endTime}
                      onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                  <Label htmlFor="my-exam-online" className="text-xs font-medium cursor-pointer">
                    {t("exam_is_online_label")}
                  </Label>
                  <Switch
                    id="my-exam-online"
                    checked={form.isOnline}
                    onCheckedChange={(checked) => setForm((p) => ({ ...p, isOnline: checked }))}
                  />
                </div>

                {!form.isOnline && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t("sched_building")}</Label>
                      <Input
                        value={form.building}
                        onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t("sched_room")}</Label>
                      <Input
                        value={form.room}
                        onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {form.mode !== "RESET_OFFICIAL" && (
              <div className="space-y-1.5">
                <Label className="text-xs">{t("notes")}</Label>
                <Textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
            )}

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant="pillPrimary"
                disabled={saving}
                className="gap-1.5"
                data-testid="my-exam-override-save-btn"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ExamCalendarExportDialog
        open={calDialogOpen}
        onOpenChange={setCalDialogOpen}
        termName={termName}
        termCode={termCode}
        exams={icsEntries}
      />
    </div>
  );
}
