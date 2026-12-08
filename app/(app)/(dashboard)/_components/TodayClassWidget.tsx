"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CalendarPlus, Clock, Laptop, MapPin } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { isOnlineScheduleEntry } from "@/lib/schedule/time";
import { normalizeBuildingKey } from "@/lib/schedule/analytics-validation";
import {
  DAY_LABEL_KEYS,
  formatDurationShort,
  getRiyadhNow,
  resolveCurrentOrNextClass,
} from "../../schedule/_lib/utils";
import { CalendarExportDialog } from "../../schedule/_components/CalendarExportDialog";
import type { DashboardScheduleSummary } from "../_lib/studentDashboard";

interface TodayClassWidgetProps {
  scheduleSummary: DashboardScheduleSummary;
}

export function TodayClassWidget({ scheduleSummary }: TodayClassWidgetProps) {
  const { t, lang } = useI18n();
  const [riyadhClock, setRiyadhClock] = useState(() => getRiyadhNow());
  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRiyadhClock(getRiyadhNow());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayOverrides = scheduleSummary.today_campus_overrides ?? [];

  const matchingOverrideForEntry = (entry: DashboardScheduleSummary["entries"][number]) => {
    if (entry.dayOfWeek !== riyadhClock.dayOfWeek) return null;
    const whole = todayOverrides.find((ov) => ov.building === null);
    if (whole) return whole;
    if (!entry.building) return null;
    const entryKey = normalizeBuildingKey(entry.building);
    return (
      todayOverrides.find(
        (ov) => ov.building !== null && normalizeBuildingKey(ov.building) === entryKey,
      ) ?? null
    );
  };

  // Skip entries that are CANCELLED via single-date exception or SUSPENDED via CampusDayOverride today
  const effectiveEntries = scheduleSummary.entries.filter((entry) => {
    if (entry.dayOfWeek !== riyadhClock.dayOfWeek) return true;
    if (entry.todayException?.type === "CANCELLED") return false;
    const ov = matchingOverrideForEntry(entry);
    if (ov?.type === "SUSPENDED") return false;
    return true;
  });

  const live = resolveCurrentOrNextClass(effectiveEntries, riyadhClock);
  if (live.kind === "none") return null;

  const entry = live.entry;
  const isTodayEntry = live.kind === "in_progress" || live.kind === "upcoming_today";
  const matchedOv = isTodayEntry ? matchingOverrideForEntry(entry) : null;
  const isMovedOnlineToday =
    isTodayEntry &&
    (entry.todayException?.type === "ONLINE" || matchedOv?.type === "ONLINE_ONLY");
  const isOnline = isOnlineScheduleEntry(entry) || isMovedOnlineToday;
  const location = [entry.building, entry.room].filter(Boolean).join(" · ");

  const term = scheduleSummary.active_term;
  const termName = lang === "ar" ? term.name_ar || term.name_en : term.name_en || term.name_ar;

  return (
    <>
      <div
        className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card"
        data-testid="today-class-widget"
      >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={
              live.kind === "in_progress"
                ? "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600"
                : "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary"
            }
          >
            <CalendarDays className="h-5 w-5" />
          </div>

          <div className="min-w-0 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {live.kind === "in_progress"
                  ? t("sched_widget_in_progress")
                  : live.kind === "upcoming_today"
                    ? t("sched_widget_next_today")
                    : t("sched_widget_next_class_day")}
              </span>

              {live.kind === "in_progress" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {t("sched_in_progress_remaining").replace(
                    "{duration}",
                    formatDurationShort(live.minutesRemaining, lang),
                  )}
                </span>
              )}

              {live.kind === "upcoming_today" && (
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                  {t("sched_starts_in").replace(
                    "{duration}",
                    formatDurationShort(live.minutesUntil, lang),
                  )}
                </span>
              )}

              {live.kind === "next_day" && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {t(DAY_LABEL_KEYS[entry.dayOfWeek].full)}
                </span>
              )}

              {isOnline && (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-sky-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 border border-sky-200/80"
                  data-testid="today-widget-online-badge"
                >
                  <Laptop className="h-3 w-3" />
                  <span>
                    {isMovedOnlineToday
                      ? t("sched_widget_online_today")
                      : t("sched_online_badge")}
                  </span>
                </span>
              )}
            </div>

            <p className="mt-1 text-sm sm:text-base font-bold text-slate-900 truncate">
              {entry.courseCode && (
                <span dir="ltr" className="me-1.5 text-primary tabular-nums">
                  {entry.courseCode}
                </span>
              )}
              <span>{entry.courseName}</span>
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span dir="ltr" className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {entry.startTime}–{entry.endTime}
              </span>
              {location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span dir="ltr">{location}</span>
                </span>
              )}
              <span className="text-[11px] text-slate-400 tabular-nums">
                ({t("sched_riyadh_time_label")}{" "}
                <span dir="ltr" className="inline-block">
                  {riyadhClock.timeText}
                </span>
                )
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="pillSecondary"
            size="sm"
            onClick={() => setCalendarDialogOpen(true)}
            className="gap-1.5"
            data-testid="widget-export-ics-btn"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("cal_add_to_calendar")}</span>
          </Button>

          <Button
            asChild
            variant="pillPrimary"
            size="sm"
            className="gap-1.5"
            data-testid="widget-open-schedule-btn"
          >
            <Link href="/schedule">
              <span>{t("sched_open_schedule")}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
            </Link>
          </Button>
        </div>
      </div>
      </div>

      <CalendarExportDialog
        open={calendarDialogOpen}
        onOpenChange={setCalendarDialogOpen}
        termName={termName}
        termCode={term.code}
        termStartDate={term.start_date}
        termEndDate={term.end_date}
        entries={scheduleSummary.entries}
      />
    </>
  );
}
