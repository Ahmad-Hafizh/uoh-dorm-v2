"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bus,
  CalendarDays,
  Clock,
  FileText,
  Laptop,
  Loader2,
  MapPin,
} from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  formatMinuteTo24h,
  isOnlineScheduleEntry,
  type DailyScheduleSummary,
  type ScheduleOverlap,
} from "@/lib/schedule/time";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileViewButton } from "@/components/shared/FilePreview";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { AcademicTermDto, StudentScheduleDto } from "../../schedule/_lib/types";
import { DAY_LABEL_KEYS, SESSION_TYPE_KEYS } from "../../schedule/_lib/utils";

interface StudentScheduleDetailResponse {
  student: {
    userId: string;
    universityId: string | null;
    name: string;
    arabicName: string | null;
    roomNumber: string | null;
    residenceStatus: string;
    program: { id: string; nameEn: string; nameAr: string | null } | null;
  };
  term: AcademicTermDto | null;
  schedule: StudentScheduleDto | null;
  overlaps: ScheduleOverlap[];
  dailySummaries: DailyScheduleSummary[];
}

interface StudentScheduleInspectDialogProps {
  studentId: string | null;
  termId?: string | null;
  onClose: () => void;
}

export function StudentScheduleInspectDialog({
  studentId,
  termId,
  onClose,
}: StudentScheduleInspectDialogProps) {
  const { t, lang } = useI18n();
  const [data, setData] = useState<StudentScheduleDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const qs = termId ? `?termId=${encodeURIComponent(termId)}` : "";
        const res = await api.get<StudentScheduleDetailResponse>(
          `/schedules/${encodeURIComponent(studentId)}${qs}`,
        );
        if (active) setData(res.data);
      } catch (e) {
        if (active) {
          const detail = axios.isAxiosError(e)
            ? (e.response?.data as { detail?: string } | undefined)?.detail
            : undefined;
          setErrorMsg(detail ?? t("sched_load_error_desc"));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [studentId, termId, t]);

  const studentName = data?.student
    ? lang === "ar" && data.student.arabicName
      ? data.student.arabicName
      : data.student.name
    : t("trans_inspect_schedule_title");

  return (
    <Dialog open={Boolean(studentId)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="w-[calc(100vw-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl"
        data-testid="student-schedule-inspect-dialog"
      >
        <DialogHeader className="text-start">
          <DialogTitle className="text-lg font-bold text-slate-900">{studentName}</DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {data?.student
              ? [
                  data.student.universityId,
                  data.student.roomNumber ? `${t("room")} ${data.student.roomNumber}` : null,
                  data.term
                    ? lang === "ar"
                      ? data.term.nameAr
                      : data.term.nameEn
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : t("trans_inspect_schedule_desc")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : errorMsg ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-700">
            {errorMsg}
          </div>
        ) : !data?.schedule || data.schedule.entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center text-xs text-slate-500">
            {t("trans_student_no_schedule")}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Meta Badges */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  tone={data.schedule.needsTransport ? "info" : "neutral"}
                  label={
                    data.schedule.needsTransport
                      ? t("sched_transport_on")
                      : t("sched_transport_off")
                  }
                  dot
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                  <Bus className="h-3.5 w-3.5 text-slate-500" />
                  {data.schedule.entries.length} {t("sched_sessions_unit")} ·{" "}
                  {data.schedule.totalCredits ?? 0} {t("sched_credits_unit")}
                </span>
              </div>

              {data.schedule.sourceFileId && (
                <FileViewButton
                  fileId={data.schedule.sourceFileId}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <span>{t("sched_source_pdf")}</span>
                </FileViewButton>
              )}
            </div>

            {/* Sun-Thu Daily Summary Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {data.dailySummaries.map((d) => (
                <div
                  key={d.dayOfWeek}
                  className="rounded-2xl border border-border-subtle bg-slate-50/70 p-2.5 text-start"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      {t(DAY_LABEL_KEYS[d.dayOfWeek].short)}
                    </span>
                    {d.hasLongGap && <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                  </div>
                  {d.entryCount > 0 && d.earliestStartMinute != null && d.latestEndMinute != null ? (
                    <>
                      <p dir="ltr" className="mt-1 text-xs font-bold text-slate-900 tabular-nums">
                        {formatMinuteTo24h(d.earliestStartMinute)}–
                        {formatMinuteTo24h(d.latestEndMinute)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                        {d.entryCount} {t("sched_sessions_unit")}
                        {d.hasLongGap ? ` · ${Math.round((d.maxGapMinutes / 60) * 10) / 10}h gap` : ""}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-slate-400">—</p>
                  )}
                </div>
              ))}
            </div>

            {/* Chronological Class List */}
            <div className="space-y-2">
              {data.schedule.entries.map((entry) => {
                const loc = [entry.building, entry.room].filter(Boolean).join(" · ");
                const online = isOnlineScheduleEntry(entry);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-1.5 rounded-2xl border border-border-subtle bg-white p-3 sm:flex-row sm:items-center sm:justify-between text-start"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          <CalendarDays className="h-3 w-3" />
                          {t(DAY_LABEL_KEYS[entry.dayOfWeek].short)}
                        </span>
                        {entry.courseCode && (
                          <span
                            dir="ltr"
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums"
                          >
                            {entry.courseCode}
                          </span>
                        )}
                        <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {t(SESSION_TYPE_KEYS[entry.sessionType].short)}
                        </span>
                        {online && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100/90 px-2 py-0.5 text-[10px] font-semibold text-sky-800 border border-sky-200/80">
                            <Laptop className="h-3 w-3" />
                            <span>{t("sched_online_badge")}</span>
                          </span>
                        )}
                        {(entry.exceptions ?? []).map((ex) => (
                          <span
                            key={ex.id}
                            className={
                              ex.type === "CANCELLED"
                                ? "rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200 tabular-nums"
                                : "rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200 tabular-nums"
                            }
                          >
                            {ex.type === "CANCELLED"
                              ? t("sched_ex_badge_cancelled")
                              : t("sched_ex_badge_online")}{" "}
                            <span dir="ltr" className="inline-block">
                              {ex.date}
                            </span>
                          </span>
                        ))}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {entry.courseName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 shrink-0">
                      <span dir="ltr" className="inline-flex items-center gap-1 font-semibold tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {entry.startTime}–{entry.endTime}
                      </span>
                      {loc && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span dir="ltr">{loc}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
