"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bus,
  CalendarOff,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type {
  TransportAnalyticsResponse,
  TransportBucketDto,
} from "@/lib/server/transport-analytics";
import type { ScheduleDayOfWeek } from "@/lib/schedule/time";
import { DAY_LABEL_KEYS } from "../../schedule/_lib/utils";

interface BusWavesTabProps {
  analytics: TransportAnalyticsResponse;
  onSelectDay: (day: ScheduleDayOfWeek) => void;
  onSelectBucket: (direction: "outbound" | "return", bucket: TransportBucketDto) => void;
  onInspectStudent: (studentId: string) => void;
}

function heatCellClass(count: number, maxCount: number, isSelectedDay: boolean): string {
  if (count === 0) {
    return isSelectedDay
      ? "bg-blue-50/40 text-slate-400"
      : "bg-slate-50/60 text-slate-400";
  }
  const ratio = maxCount > 0 ? count / maxCount : 0;
  if (ratio >= 0.75) return "bg-primary text-white font-bold";
  if (ratio >= 0.45) return "bg-blue-200/80 text-blue-950 font-semibold";
  return "bg-blue-50 text-blue-900 font-medium";
}

function barColorClass(status: "OK" | "NEAR_FULL" | "OVER_CAPACITY"): string {
  if (status === "OVER_CAPACITY") return "bg-rose-500";
  if (status === "NEAR_FULL") return "bg-amber-500";
  return "bg-primary";
}

export function BusWavesTab({
  analytics,
  onSelectDay,
  onSelectBucket,
  onInspectStudent,
}: BusWavesTabProps) {
  const { t, lang } = useI18n();
  const [excludedOpen, setExcludedOpen] = useState(true);
  const [exceptionsOpen, setExceptionsOpen] = useState(true);
  const [checkinsOpen, setCheckinsOpen] = useState(true);

  const earlyReturnRiders = analytics.returnBuckets.flatMap((b) =>
    b.students.filter((st) => st.isEarlyReturnCheckin),
  );

  const waveCols = analytics.weeklyMatrix[0]?.returnWaves ?? [];
  const maxMatrixCell = analytics.weeklyMatrix.reduce(
    (max, row) => Math.max(max, ...row.returnWaves.map((w) => w.riderCount)),
    0,
  );
  const maxReturnRiders = Math.max(1, ...analytics.returnBuckets.map((b) => b.riderCount));
  const maxOutboundRiders = Math.max(1, ...analytics.outboundBuckets.map((b) => b.riderCount));

  const renderBucketList = (
    direction: "outbound" | "return",
    buckets: TransportBucketDto[],
    maxVal: number,
  ) => {
    if (buckets.length === 0) {
      return (
        <EmptyState
          icon={Bus}
          compact
          title={t("trans_no_demand_day_title")}
          description={t("trans_no_demand_day_desc")}
        />
      );
    }

    return (
      <div className="space-y-2.5">
        {buckets.map((bucket) => {
          const widthPct =
            bucket.riderCount === 0
              ? 0
              : Math.max(6, Math.min(100, Math.round((bucket.riderCount / maxVal) * 100)));
          const statusTone =
            bucket.allocation.status === "OVER_CAPACITY"
              ? "destructive"
              : bucket.allocation.status === "NEAR_FULL"
                ? "warning"
                : "success";
          const statusLabel =
            bucket.allocation.status === "OVER_CAPACITY"
              ? t("trans_status_over_capacity")
              : bucket.allocation.status === "NEAR_FULL"
                ? t("trans_status_near_full")
                : t("trans_status_ok");

          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => onSelectBucket(direction, bucket)}
              className="group w-full rounded-2xl border border-border-subtle bg-slate-50/60 p-3.5 text-start transition-all hover:border-blue-200 hover:bg-white hover:shadow-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              data-testid={`transport-bucket-row-${direction}-${bucket.key}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-900 border border-slate-200/80 tabular-nums"
                  >
                    <Clock className="h-3 w-3 text-primary" />
                    {bucket.label}
                  </span>

                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {bucket.riderCount}{" "}
                    <span className="text-xs font-medium text-slate-500">
                      {t("trans_riders_unit")}
                    </span>
                  </span>

                  {bucket.potentialEarlyReleaseCount > 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 border border-sky-200/80 tabular-nums"
                      data-testid={`transport-bucket-early-release-${direction}-${bucket.key}`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {t("trans_potential_early_badge").replace(
                        "{count}",
                        String(bucket.potentialEarlyReleaseCount),
                      )}
                    </span>
                  )}

                  {bucket.longGapCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/80 tabular-nums">
                      <AlertTriangle className="h-3 w-3" />
                      {bucket.longGapCount} {t("trans_long_gap_short")}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200/80 tabular-nums">
                    {bucket.allocation.busesNeeded} {t("trans_buses_unit")} ·{" "}
                    {bucket.allocation.allocatedCapacity} {t("trans_seats_unit")}
                  </span>
                  {bucket.riderCount > 0 && (
                    <StatusBadge
                      tone={statusTone}
                      label={`${statusLabel} ${bucket.allocation.loadPercent}%`}
                      className="text-[11px]"
                    />
                  )}
                  <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:text-primary rtl-flip" />
                </div>
              </div>

              {/* RTL-safe horizontal progress track */}
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    barColorClass(bucket.allocation.status),
                  )}
                  style={{ width: `${widthPct}%` }}
                />
              </div>

              {/* Zone Breakdown & Assigned Buses Chips */}
              {(bucket.zoneBreakdown.length > 0 || bucket.assignedBuses.length > 0) && (
                <div className="mt-2.5 flex flex-col gap-1.5 border-t border-slate-200/60 pt-2">
                  {bucket.zoneBreakdown.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {bucket.zoneBreakdown.map((zb) => (
                        <span
                          key={zb.zoneCode}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200/80 tabular-nums"
                        >
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[180px]">
                            {lang === "ar" ? zb.nameAr : zb.nameEn}:
                          </span>
                          <strong className="text-slate-900">{zb.riderCount}</strong>
                          {zb.potentialEarlyReleaseCount > 0 && (
                            <span className="text-sky-700 font-semibold">
                              (+{zb.potentialEarlyReleaseCount})
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {bucket.assignedBuses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {t("trans_assigned_buses_label")}:
                      </span>
                      {bucket.assignedBuses.map((ab) => {
                        const zoneText = ab.zoneId
                          ? lang === "ar"
                            ? ab.zoneNameAr
                            : ab.zoneNameEn
                          : t("trans_all_zones_combined");
                        return (
                          <span
                            key={ab.assignmentId}
                            className="inline-flex items-center gap-1 rounded-full bg-blue-50/80 px-2 py-0.5 text-[11px] font-medium text-blue-900 border border-blue-200/70 tabular-nums"
                          >
                            <Bus className="h-3 w-3 text-primary shrink-0" />
                            <span className="font-semibold">{ab.busName}</span>
                            <span className="text-blue-700">({ab.capacity})</span>
                            {zoneText && (
                              <span className="text-blue-700/80 truncate max-w-[150px]">
                                · {zoneText}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* 1. Weekly Matrix / Heatmap */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-start">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_weekly_matrix_title")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t("trans_weekly_matrix_desc")}</p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {t("trans_selected_day_label")}:{" "}
            <strong className="text-slate-900">
              {t(DAY_LABEL_KEYS[analytics.filters.selectedDay].full)}
            </strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                <th className="px-3 py-2.5 text-start font-semibold">{t("sched_field_day")}</th>
                {waveCols.map((col) => (
                  <th
                    key={col.key}
                    dir="ltr"
                    className="px-2.5 py-2.5 text-center font-semibold tabular-nums"
                  >
                    {col.label}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-center font-semibold">{t("trans_total_riders")}</th>
                <th className="px-3 py-2.5 text-center font-semibold">{t("trans_long_gap_short")}</th>
              </tr>
            </thead>
            <tbody>
              {analytics.weeklyMatrix.map((row) => {
                const isSelected = row.dayOfWeek === analytics.filters.selectedDay;
                return (
                  <tr
                    key={row.dayOfWeek}
                    onClick={() => onSelectDay(row.dayOfWeek)}
                    className={cn(
                      "cursor-pointer border-b border-slate-100 transition-colors hover:bg-blue-50/30",
                      isSelected && "bg-blue-50/50",
                    )}
                  >
                    <td className="px-3 py-2.5 text-start font-semibold text-slate-900 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {isSelected && (
                          <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        )}
                        <span>{t(DAY_LABEL_KEYS[row.dayOfWeek].full)}</span>
                      </span>
                    </td>

                    {row.returnWaves.map((cell) => (
                      <td key={cell.key} className="p-1.5 text-center">
                        <div
                          className={cn(
                            "mx-auto flex h-8 min-w-[44px] items-center justify-center rounded-lg px-2 tabular-nums transition-colors",
                            heatCellClass(cell.riderCount, maxMatrixCell, isSelected),
                            cell.status === "OVER_CAPACITY" && "ring-2 ring-rose-500",
                          )}
                          title={`${cell.riderCount} ${t("trans_riders_unit")} · ${cell.busesNeeded} ${t("trans_buses_unit")}`}
                        >
                          {cell.riderCount}
                        </div>
                      </td>
                    ))}

                    <td className="px-3 py-2.5 text-center font-bold text-slate-900 tabular-nums">
                      {row.totalRiders}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums">
                      {row.longGapCount > 0 ? (
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {row.longGapCount}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Return Waves & Outbound Slots */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-3">
          <div className="text-start">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_return_waves_section")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t("trans_click_wave_drilldown")}</p>
          </div>
          {renderBucketList("return", analytics.returnBuckets, maxReturnRiders)}
        </section>

        <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-3">
          <div className="text-start">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_outbound_slots_section")}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t("trans_outbound_slots_desc")}</p>
          </div>
          {renderBucketList("outbound", analytics.outboundBuckets, maxOutboundRiders)}
        </section>
      </div>

      {/* 3. Excluded — Approved Permissions (DATE mode only) */}
      {analytics.filters.mode === "DATE" && (
        <>
          <section
            className="rounded-[20px] border border-emerald-200/80 bg-white shadow-card overflow-hidden"
            data-testid="transport-excluded-permissions-panel"
          >
            <button
              type="button"
              onClick={() => setExcludedOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 bg-emerald-50/60 px-5 py-4 text-start transition-colors hover:bg-emerald-50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-emerald-600 shadow-control">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {t("trans_excluded_leave_title")} ({analytics.excludedStudents.length})
                  </h3>
                  <p className="text-xs text-slate-600">{t("trans_excluded_leave_desc")}</p>
                </div>
              </div>
              {excludedOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </button>

            {excludedOpen && (
              <div className="p-4 sm:p-5">
                {analytics.excludedStudents.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    {t("trans_no_excluded_leave")}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {analytics.excludedStudents.map((st) => {
                      const displayName = lang === "ar" && st.arabicName ? st.arabicName : st.name;
                      return (
                        <div
                          key={st.studentId}
                          className="flex items-start justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 text-start"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {displayName}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {st.universityId ?? "—"}
                              {st.roomNumber ? ` · ${t("room")} ${st.roomNumber}` : ""}
                            </p>
                            <p className="text-[11px] text-emerald-700 font-medium tabular-nums">
                              <span dir="ltr" className="inline-block">
                                {st.startDate} → {st.endDate}
                              </span>
                              {st.destination ? ` · ${st.destination}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectStudent(st.studentId)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-primary border border-slate-200 hover:bg-blue-50"
                          >
                            <Users className="h-3 w-3" />
                            <span>{t("trans_view_schedule")}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3b. Student Bus Check-ins (DATE mode only: Not Riding & Early Return) */}
          <section
            className="rounded-[20px] border border-blue-200/80 bg-white shadow-card overflow-hidden"
            data-testid="transport-student-checkins-panel"
          >
            <button
              type="button"
              onClick={() => setCheckinsOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 bg-blue-50/60 px-5 py-4 text-start transition-colors hover:bg-blue-50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-primary shadow-control">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {t("trans_checkins_panel_title")} ({analytics.checkinsSummary.totalCount})
                  </h3>
                  <p className="text-xs text-slate-600">{t("trans_checkins_panel_desc")}</p>
                </div>
              </div>
              {checkinsOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </button>

            {checkinsOpen && (
              <div className="p-4 sm:p-5">
                {analytics.optedOutStudents.length === 0 && earlyReturnRiders.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    {t("trans_checkins_empty")}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {analytics.optedOutStudents.map((st) => {
                      const displayName = lang === "ar" && st.arabicName ? st.arabicName : st.name;
                      return (
                        <div
                          key={`opt-${st.checkinId}`}
                          className="flex items-start justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 text-start"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {displayName}
                              </p>
                              <StatusBadge
                                tone="neutral"
                                label={t("trans_checkin_not_riding_badge")}
                                className="text-[10px] py-0 px-1.5"
                              />
                            </div>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {st.universityId ?? "—"}
                              {st.roomNumber ? ` · ${t("room")} ${st.roomNumber}` : ""}
                            </p>
                            {st.reason && (
                              <p className="text-[11px] text-slate-600 truncate">{st.reason}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectStudent(st.studentId)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-primary border border-slate-200 hover:bg-blue-50"
                          >
                            <Users className="h-3 w-3" />
                            <span>{t("trans_view_schedule")}</span>
                          </button>
                        </div>
                      );
                    })}

                    {earlyReturnRiders.map((st) => {
                      const displayName = lang === "ar" && st.arabicName ? st.arabicName : st.name;
                      return (
                        <div
                          key={`early-${st.studentId}`}
                          className="flex items-start justify-between gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/40 p-3 text-start"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {displayName}
                              </p>
                              <StatusBadge
                                tone="info"
                                label={`${t("trans_checkin_early_return_badge")} · ${st.returnWaveLabel}`}
                                className="text-[10px] py-0 px-1.5"
                              />
                            </div>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {st.universityId ?? "—"}
                              {st.roomNumber ? ` · ${t("room")} ${st.roomNumber}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectStudent(st.studentId)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-primary border border-slate-200 hover:bg-blue-50"
                          >
                            <Users className="h-3 w-3" />
                            <span>{t("trans_view_schedule")}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 4. Single-Date Class Exceptions (DATE mode only) */}
          <section
            className="rounded-[20px] border border-amber-200/80 bg-white shadow-card overflow-hidden"
            data-testid="transport-class-exceptions-panel"
          >
            <button
              type="button"
              onClick={() => setExceptionsOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 bg-amber-50/60 px-5 py-4 text-start transition-colors hover:bg-amber-50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-amber-600 shadow-control">
                  <CalendarOff className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {t("trans_class_ex_title")} ({analytics.classExceptionsSummary.totalCount})
                  </h3>
                  <p className="text-xs text-slate-600">{t("trans_class_ex_desc")}</p>
                </div>
              </div>
              {exceptionsOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </button>

            {exceptionsOpen && (
              <div className="p-4 sm:p-5">
                {analytics.classExceptionsSummary.items.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    {t("trans_class_ex_empty")}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {analytics.classExceptionsSummary.items.map((item) => {
                      const displayName =
                        lang === "ar" && item.arabicName ? item.arabicName : item.name;
                      return (
                        <div
                          key={item.exceptionId}
                          className="flex items-start justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 text-start"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {displayName}
                              </p>
                              <StatusBadge
                                tone={item.type === "CANCELLED" ? "destructive" : "info"}
                                label={
                                  item.type === "CANCELLED"
                                    ? t("sched_ex_type_cancelled")
                                    : t("sched_ex_type_online")
                                }
                                className="text-[10px] py-0 px-1.5"
                              />
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">
                              {item.courseCode ? `${item.courseCode} — ` : ""}
                              {item.courseName}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              <span dir="ltr" className="inline-block">
                                {item.startTime}–{item.endTime}
                              </span>
                              {item.building ? ` · ${item.building}` : ""}
                              {item.reason ? ` · ${item.reason}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectStudent(item.studentId)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-primary border border-slate-200 hover:bg-blue-50"
                          >
                            <Users className="h-3 w-3" />
                            <span>{t("trans_view_schedule")}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
