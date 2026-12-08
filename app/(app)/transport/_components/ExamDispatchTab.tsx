"use client";

import { useState } from "react";
import {
  Bus,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  Laptop,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import type {
  ExamSlotBucketDto,
  ExamTransportAnalyticsResponse,
} from "@/lib/server/exams";
import type { ExamRiderRef } from "@/lib/schedule/exam-engine";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { DAY_LABEL_KEYS } from "../../schedule/_lib/utils";
import { AutoSuggestDialog } from "./AutoSuggestDialog";

interface ExamDispatchTabProps {
  examAnalytics: ExamTransportAnalyticsResponse;
  isAdmin: boolean;
  onSelectDate: (date: string) => void;
  onExportExcel: () => void;
  onInspectStudent: (studentId: string) => void;
  onGoToExamMaster: () => void;
  onRefresh: () => Promise<void>;
}

function formatShortCalendarDate(isoDate: string, lang: "en" | "ar"): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  try {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
    }).format(dt);
  } catch {
    return isoDate.slice(5);
  }
}

export function ExamDispatchTab({
  examAnalytics,
  isAdmin,
  onSelectDate,
  onExportExcel,
  onInspectStudent,
  onGoToExamMaster,
  onRefresh,
}: ExamDispatchTabProps) {
  const { t, lang, dir } = useI18n();
  const [drilldownBucket, setDrilldownBucket] = useState<ExamSlotBucketDto | null>(null);
  const [autoSuggestOpen, setAutoSuggestOpen] = useState(false);

  const {
    examDatesOverview,
    selectedDate,
    outboundBuckets,
    returnBuckets,
    twoExamsStayStudents,
    onlineOnlyStudents,
    excludedPermissions,
    optedOutCheckins,
    summary,
  } = examAnalytics;

  if (examDatesOverview.length === 0) {
    return (
      <div className="rounded-[20px] border border-border bg-white p-6 shadow-card">
        <EmptyState
          icon={GraduationCap}
          title={t("exam_dispatch_empty_title")}
          description={t("exam_dispatch_empty_desc")}
          action={
            <Button type="button" variant="pillPrimary" onClick={onGoToExamMaster}>
              {t("trans_tab_exam_master")}
            </Button>
          }
        />
      </div>
    );
  }

  const allSlots: ExamSlotBucketDto[] = [
    outboundBuckets[0],
    returnBuckets[0],
    outboundBuckets[1],
    returnBuckets[1],
  ].filter((b): b is ExamSlotBucketDto => Boolean(b));

  const renderSlotCard = (bucket: ExamSlotBucketDto) => {
    const isOutbound = bucket.direction === "OUTBOUND";
    const assignedCapacity = bucket.assignedBuses.reduce((s, b) => s + b.capacity, 0);
    const effectiveCap =
      assignedCapacity > 0 ? assignedCapacity : bucket.allocation.allocatedCapacity;
    const effectiveLoad =
      effectiveCap > 0 ? Math.round((bucket.riderCount / effectiveCap) * 100) : 0;

    const statusTone =
      bucket.riderCount === 0
        ? "neutral"
        : bucket.riderCount > effectiveCap && effectiveCap > 0
          ? "destructive"
          : effectiveLoad >= 85
            ? "warning"
            : "success";

    const statusText =
      bucket.riderCount === 0
        ? t("trans_as_rationale_no_demand")
        : statusTone === "destructive"
          ? t("trans_status_over_capacity")
          : statusTone === "warning"
            ? t("trans_status_near_full")
            : t("trans_status_ok");

    return (
      <button
        key={bucket.key}
        type="button"
        onClick={() => setDrilldownBucket(bucket)}
        className="group flex flex-col justify-between rounded-[20px] border border-border bg-white p-4 sm:p-5 text-start shadow-card transition-all hover:border-blue-300 hover:shadow-md"
        data-testid={`exam-slot-card-${bucket.key}`}
      >
        <div className="space-y-3 w-full">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                  isOutbound ? "bg-blue-50 text-primary" : "bg-emerald-50 text-emerald-600",
                )}
              >
                <Clock className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="text-lg font-bold tracking-tight text-slate-900 tabular-nums">
                    {bucket.label}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      isOutbound
                        ? "bg-blue-50 text-blue-700"
                        : "bg-emerald-50 text-emerald-700",
                    )}
                  >
                    {isOutbound
                      ? bucket.session === 1
                        ? t("exam_slot_out_s1")
                        : t("exam_slot_out_s2")
                      : bucket.session === 1
                        ? t("exam_slot_ret_s1")
                        : t("exam_slot_ret_s2")}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {bucket.session === 1 ? t("exam_session_1_label") : t("exam_session_2_label")}
                </p>
              </div>
            </div>

            <StatusBadge tone={statusTone} label={statusText} className="shrink-0" />
          </div>

          {/* Big Rider Number + Capacity */}
          <div className="flex items-baseline justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {bucket.riderCount}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {t("trans_riders_unit")}
              </span>
            </div>

            <div className="text-end text-xs text-slate-500 tabular-nums">
              {effectiveCap > 0 ? (
                <span>
                  {effectiveLoad}% · {bucket.riderCount}/{effectiveCap} {t("trans_seats_unit")}
                </span>
              ) : (
                <span>
                  {bucket.allocation.busesNeeded} {t("trans_buses_unit")}
                </span>
              )}
            </div>
          </div>

          {/* Zone Breakdown */}
          {bucket.zoneBreakdown.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {bucket.zoneBreakdown.map((zb) => (
                <span
                  key={zb.zoneId ?? zb.zoneCode}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 tabular-nums"
                >
                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                  <span>{lang === "ar" ? zb.nameAr : zb.nameEn}:</span>
                  <strong className="font-bold text-slate-900">{zb.riderCount}</strong>
                </span>
              ))}
            </div>
          )}

          {/* Assigned Buses */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {bucket.assignedBuses.length > 0 ? (
              bucket.assignedBuses.map((b) => (
                <span
                  key={b.assignmentId}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/70 px-2.5 py-0.5 text-[11px] text-slate-700 tabular-nums"
                >
                  <Bus className="h-3 w-3 text-primary shrink-0" />
                  <span className="font-semibold text-slate-900">{b.busName}</span>
                  <span className="text-slate-400">({b.capacity})</span>
                  <span className="text-slate-300">·</span>
                  <span className="truncate max-w-[130px]">
                    {b.zoneId
                      ? lang === "ar"
                        ? b.zoneNameAr || b.zoneNameEn
                        : b.zoneNameEn || b.zoneNameAr
                      : t("trans_all_zones_combined")}
                  </span>
                </span>
              ))
            ) : (
              <span className="text-[11px] text-slate-400">{t("trans_no_assigned_buses")}</span>
            )}
          </div>
        </div>

        <div className="mt-3 flex w-full items-center justify-end gap-1 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-primary">
          <span>{t("exam_view_riders_list")}</span>
          <ChevronRight className="h-3.5 w-3.5 rtl-flip transition-transform group-hover:translate-x-0.5" />
        </div>
      </button>
    );
  };

  const renderStudentRow = (st: ExamRiderRef, extraBadge?: string) => (
    <button
      key={st.studentId}
      type="button"
      onClick={() => onInspectStudent(st.studentId)}
      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-start text-xs transition-colors hover:bg-slate-100/80"
    >
      <div className="min-w-0">
        <p className="font-semibold text-slate-900 truncate">
          {lang === "ar" && st.arabicName ? st.arabicName : st.name}
        </p>
        <p className="text-[11px] text-slate-500 truncate">
          {st.courseLabels.join(" · ")}
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {st.roomNumber && (
          <span dir="ltr" className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600 border border-slate-200">
            {st.roomNumber}
          </span>
        )}
        {extraBadge && (
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
            {extraBadge}
          </span>
        )}
      </div>
    </button>
  );

  return (
    <div className="space-y-4" data-testid="exam-dispatch-tab">
      {/* 1. Chronological Exam Dates Strip + Actions */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3.5 text-start">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              {t("exam_dispatch_dates_title")}
            </h2>
            <p className="text-xs text-slate-500">{t("exam_dispatch_dates_desc")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedDate && (
              <Button
                type="button"
                size="sm"
                variant="pillSecondary"
                onClick={() => setAutoSuggestOpen(true)}
                className="gap-1.5"
                data-testid="exam-auto-suggest-btn"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>{t("exam_auto_suggest_btn")}</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="pillPrimary"
              onClick={onExportExcel}
              className="gap-1.5"
              data-testid="exam-export-excel-btn"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t("exam_export_excel_btn")}</span>
            </Button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {examDatesOverview.map((item) => {
            const active = item.date === selectedDate;
            return (
              <button
                key={item.date}
                type="button"
                onClick={() => onSelectDate(item.date)}
                className={cn(
                  "flex shrink-0 flex-col items-start gap-1 rounded-2xl border px-3.5 py-2.5 text-start transition-all min-w-[118px]",
                  active
                    ? "border-primary bg-blue-50/70 shadow-xs"
                    : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white",
                )}
                data-testid={`exam-date-chip-${item.date}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={cn(
                      "text-[11px] font-semibold",
                      active ? "text-primary" : "text-slate-500",
                    )}
                  >
                    {t(DAY_LABEL_KEYS[item.dayOfWeek].short)}
                  </span>
                  {item.hasDateTripOverride && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                      title={t("exam_date_custom_route_hint")}
                    />
                  )}
                </div>
                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">
                  {formatShortCalendarDate(item.date, lang)}
                </span>
                <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                  <span className="font-semibold text-slate-700">
                    {item.inPersonRidersCount} {t("trans_riders_unit")}
                  </span>
                  {item.twoExamsStayCount > 0 && (
                    <span className="rounded bg-amber-100 px-1 py-0 text-[10px] font-semibold text-amber-800">
                      {item.twoExamsStayCount}×2
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 4-Slot Exam Bus Cards (08:00, 11:00, 11:40, 15:00) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {allSlots.map(renderSlotCard)}
      </div>

      {/* 3. Special Exam Context Cards: Two-Exams Stay, Online-Only, Exclusions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Staying on Campus Between Sessions */}
        <section className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3 text-start">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-600">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900">
                  {t("exam_two_exams_stay_title")}
                </h3>
                <p className="text-[11px] text-slate-500">{t("exam_two_exams_stay_desc")}</p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 tabular-nums">
              {summary.twoExamsStayCount}
            </span>
          </div>

          {twoExamsStayStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">{t("exam_none_on_date")}</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {twoExamsStayStudents.map((st) => renderStudentRow(st, "08:00 → 15:00"))}
            </div>
          )}
        </section>

        {/* Online Exam Only */}
        <section className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3 text-start">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-600">
                <Laptop className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900">
                  {t("exam_online_only_title")}
                </h3>
                <p className="text-[11px] text-slate-500">{t("exam_online_only_desc")}</p>
              </div>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-900 tabular-nums">
              {summary.onlineOnlyCount}
            </span>
          </div>

          {onlineOnlyStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">{t("exam_none_on_date")}</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {onlineOnlyStudents.map((st) => renderStudentRow(st, t("sched_online_badge")))}
            </div>
          )}
        </section>

        {/* Excluded Permissions & Check-ins */}
        <section className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3 text-start">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900">
                  {t("exam_exclusions_title")}
                </h3>
                <p className="text-[11px] text-slate-500">{t("exam_exclusions_desc")}</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 tabular-nums">
              {summary.excludedPermissionsCount + summary.optedOutCheckinsCount}
            </span>
          </div>

          {excludedPermissions.length === 0 && optedOutCheckins.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">{t("exam_none_on_date")}</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {excludedPermissions.map((st) =>
                renderStudentRow(st, t("trans_status_on_leave")),
              )}
              {optedOutCheckins.map((st) =>
                renderStudentRow(st, t("trans_checkin_not_riding_badge")),
              )}
            </div>
          )}
        </section>
      </div>

      {/* Slot Drill-down Sheet */}
      <Sheet open={Boolean(drilldownBucket)} onOpenChange={(next) => !next && setDrilldownBucket(null)}>
        <SheetContent
          side={dir === "rtl" ? "left" : "right"}
          className="w-full sm:max-w-lg overflow-y-auto"
        >
          {drilldownBucket && (
            <div className="space-y-4 text-start">
              <SheetHeader className="text-start">
                <SheetTitle className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  <span dir="ltr" className="tabular-nums">{drilldownBucket.label}</span>
                  <span>·</span>
                  <span>
                    {drilldownBucket.direction === "OUTBOUND"
                      ? t("board_dir_morning_short")
                      : t("board_dir_return_short")}
                  </span>
                </SheetTitle>
                <SheetDescription className="text-xs">
                  {selectedDate} · {drilldownBucket.riderCount} {t("trans_riders_unit")}
                </SheetDescription>
              </SheetHeader>

              {drilldownBucket.students.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  {t("exam_none_on_date")}
                </p>
              ) : (
                <div className="space-y-2">
                  {drilldownBucket.students.map((st) =>
                    renderStudentRow(
                      st,
                      st.stayingBetweenSessions
                        ? t("exam_staying_short_badge")
                        : st.zoneNameEn
                          ? lang === "ar"
                            ? st.zoneNameAr || st.zoneNameEn
                            : st.zoneNameEn
                          : undefined,
                    ),
                  )}
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Auto-Suggest Dialog (EXAM mode — STAFF read-only preview, ADMIN can apply) */}
      <AutoSuggestDialog
        open={autoSuggestOpen}
        onOpenChange={setAutoSuggestOpen}
        termId={examAnalytics.term?.id ?? null}
        activeMode="EXAM"
        isAdmin={isAdmin}
        initialDay="SUNDAY"
        examDates={examDatesOverview.map((d) => d.date)}
        initialExamDate={selectedDate}
        onApplied={onRefresh}
      />
    </div>
  );
}
