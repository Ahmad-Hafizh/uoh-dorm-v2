"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Clock, Laptop, MapPin, User } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import {
  formatMinuteTo24h,
  getRiyadhTodayIsoDate,
  isOnlineScheduleEntry,
  SAUDI_ACADEMIC_DAYS,
  type ScheduleDayOfWeek,
  type ScheduleOverlap,
} from "@/lib/schedule/time";
import { cn } from "@/lib/utils";
import type { ScheduleEntryDto } from "../_lib/types";
import {
  DAY_LABEL_KEYS,
  formatShortMonthDay,
  getRiyadhNow,
  resolveEntryColor,
  SESSION_TYPE_KEYS,
} from "../_lib/utils";

interface WeeklyTimetableGridProps {
  entries: ScheduleEntryDto[];
  overlaps: ScheduleOverlap[];
  onSelectEntry: (entry: ScheduleEntryDto) => void;
}

interface PositionedEntry {
  entry: ScheduleEntryDto;
  colIndex: number;
  colCount: number;
  hasOverlap: boolean;
}

const HOUR_HEIGHT_PX = 64;

/** Computes non-overlapping side-by-side column lanes for entries on a single day. */
function layoutDayEntries(
  dayEntries: ScheduleEntryDto[],
  overlapEntryIds: Set<string>,
): PositionedEntry[] {
  if (dayEntries.length === 0) return [];
  const sorted = [...dayEntries].sort((a, b) =>
    a.startMinute !== b.startMinute ? a.startMinute - b.startMinute : a.endMinute - b.endMinute,
  );

  // Split into connected overlap clusters so each cluster computes its own column width
  const clusters: ScheduleEntryDto[][] = [];
  let currentCluster: ScheduleEntryDto[] = [];
  let clusterMaxEnd = -1;

  for (const entry of sorted) {
    if (currentCluster.length === 0 || entry.startMinute < clusterMaxEnd) {
      currentCluster.push(entry);
      clusterMaxEnd = Math.max(clusterMaxEnd, entry.endMinute);
    } else {
      clusters.push(currentCluster);
      currentCluster = [entry];
      clusterMaxEnd = entry.endMinute;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedEntry[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: Array<{ entry: ScheduleEntryDto; colIndex: number }> = [];

    for (const entry of cluster) {
      let placed = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= entry.startMinute) {
          placed = c;
          colEnds[c] = entry.endMinute;
          break;
        }
      }
      if (placed === -1) {
        placed = colEnds.length;
        colEnds.push(entry.endMinute);
      }
      assigned.push({ entry, colIndex: placed });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const item of assigned) {
      positioned.push({
        entry: item.entry,
        colIndex: item.colIndex,
        colCount,
        hasOverlap: overlapEntryIds.has(item.entry.id) || colCount > 1,
      });
    }
  }

  return positioned;
}

export function WeeklyTimetableGrid({
  entries,
  overlaps,
  onSelectEntry,
}: WeeklyTimetableGridProps) {
  const { t, lang } = useI18n();
  const riyadhTodayIso = useMemo(() => getRiyadhTodayIsoDate(), []);

  const visibleDays = useMemo<ScheduleDayOfWeek[]>(() => {
    const days: ScheduleDayOfWeek[] = [...SAUDI_ACADEMIC_DAYS];
    if (entries.some((e) => e.dayOfWeek === "FRIDAY")) days.push("FRIDAY");
    if (entries.some((e) => e.dayOfWeek === "SATURDAY")) days.push("SATURDAY");
    return days;
  }, [entries]);

  const riyadhToday = useMemo(() => getRiyadhNow().dayOfWeek, []);

  const [mobileDay, setMobileDay] = useState<ScheduleDayOfWeek>(() =>
    SAUDI_ACADEMIC_DAYS.includes(riyadhToday as (typeof SAUDI_ACADEMIC_DAYS)[number])
      ? riyadhToday
      : "SUNDAY",
  );

  const activeMobileDay = visibleDays.includes(mobileDay) ? mobileDay : visibleDays[0];

  const overlapEntryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ov of overlaps) {
      if (ov.entryIdA) ids.add(ov.entryIdA);
      if (ov.entryIdB) ids.add(ov.entryIdB);
    }
    return ids;
  }, [overlaps]);

  const { startHour, endHour, hours } = useMemo(() => {
    let minMin = 7 * 60;
    let maxMin = 17 * 60;
    for (const e of entries) {
      if (e.startMinute < minMin) minMin = e.startMinute;
      if (e.endMinute > maxMin) maxMin = e.endMinute;
    }
    const startH = Math.max(0, Math.min(7, Math.floor(minMin / 60)));
    const endH = Math.min(24, Math.max(17, Math.ceil(maxMin / 60)));
    const list: number[] = [];
    for (let h = startH; h < endH; h++) {
      list.push(h);
    }
    return { startHour: startH, endHour: endH, hours: list };
  }, [entries]);

  const entriesByDay = useMemo(() => {
    const map = new Map<ScheduleDayOfWeek, ScheduleEntryDto[]>();
    for (const day of visibleDays) map.set(day, []);
    for (const entry of entries) {
      const list = map.get(entry.dayOfWeek);
      if (list) list.push(entry);
    }
    return map;
  }, [entries, visibleDays]);

  const totalHeightPx = (endHour - startHour) * HOUR_HEIGHT_PX;
  const mobileEntries = entriesByDay.get(activeMobileDay) ?? [];

  return (
    <div className="space-y-4">
      {/* Mobile Day Tabs + Stacked Cards (< md) */}
      <div className="md:hidden space-y-3" data-testid="schedule-mobile-view">
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
          {visibleDays.map((day) => {
            const count = (entriesByDay.get(day) ?? []).length;
            const selected = day === activeMobileDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setMobileDay(day)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all",
                  selected
                    ? "bg-white font-semibold text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                <span>{t(DAY_LABEL_KEYS[day].short)}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                      selected ? "bg-blue-50 text-primary" : "bg-slate-200/80 text-slate-600",
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {mobileEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center text-xs text-slate-500">
            {t("sched_no_classes_day")}
          </div>
        ) : (
          <div className="space-y-2.5">
            {mobileEntries.map((entry) => {
              const palette = resolveEntryColor(
                entry.color,
                entry.courseCode || entry.crn || entry.courseName,
              );
              const isOverlap = overlapEntryIds.has(entry.id);
              const isOnline = isOnlineScheduleEntry(entry);
              const location = [entry.building, entry.room].filter(Boolean).join(" · ");
              const hasPhysicalLocation =
                Boolean(location) &&
                !isOnlineScheduleEntry({
                  campus: null,
                  building: entry.building,
                  room: entry.room,
                });
              const nextException = (entry.exceptions ?? []).find(
                (ex) => ex.date >= riyadhTodayIso,
              );

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectEntry(entry)}
                  className={cn(
                    "w-full rounded-2xl border p-3.5 text-start transition-colors",
                    palette.bg,
                    isOverlap ? "border-rose-400 ring-1 ring-rose-300" : palette.border,
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.courseCode && (
                          <span
                            dir="ltr"
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                              palette.badge,
                            )}
                          >
                            {entry.courseCode}
                          </span>
                        )}
                        {entry.sessionType !== "LECTURE" && (
                          <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 border border-slate-200/80">
                            {t(SESSION_TYPE_KEYS[entry.sessionType].short)}
                          </span>
                        )}
                        {isOnline && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100/90 px-2 py-0.5 text-[10px] font-semibold text-sky-800 border border-sky-200/80">
                            <Laptop className="h-3 w-3" />
                            <span>{t("sched_online_badge")}</span>
                          </span>
                        )}
                        {nextException && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border",
                              nextException.type === "CANCELLED"
                                ? "bg-rose-100/90 text-rose-800 border-rose-200"
                                : "bg-amber-100/90 text-amber-800 border-amber-200",
                            )}
                          >
                            <span>
                              {nextException.type === "CANCELLED"
                                ? t("sched_ex_badge_cancelled")
                                : t("sched_ex_badge_online")}{" "}
                              {formatShortMonthDay(nextException.date, lang)}
                            </span>
                          </span>
                        )}
                        {isOverlap && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            <AlertTriangle className="h-3 w-3" />
                            {t("sched_overlap_badge")}
                          </span>
                        )}
                      </div>
                      <p className={cn("mt-1.5 text-sm font-semibold leading-snug", palette.text)}>
                        {entry.courseName}
                      </p>
                    </div>
                    <div
                      dir="ltr"
                      className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums border border-slate-200/70"
                    >
                      <Clock className="h-3 w-3 text-slate-500" />
                      {entry.startTime}–{entry.endTime}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    {isOnline && hasPhysicalLocation ? (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Laptop className="h-3.5 w-3.5 text-sky-600" />
                        <span>{t("sched_online_badge")}</span>
                        <span dir="ltr" className="text-slate-400">
                          · ({location})
                        </span>
                      </span>
                    ) : (
                      location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span dir="ltr">{location}</span>
                        </span>
                      )
                    )}
                    {entry.instructor && (
                      <span className="inline-flex items-center gap-1 truncate max-w-full">
                        <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{entry.instructor}</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Weekly Grid (md+) */}
      <div
        className="hidden md:block overflow-x-auto rounded-[20px] border border-border bg-white shadow-card"
        data-testid="schedule-desktop-grid"
      >
        <div className="min-w-[740px]">
          {/* Header Row */}
          <div
            className="grid border-b border-slate-200/80 bg-slate-50/70"
            style={{
              gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="p-3 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {t("sched_time_col")}
            </div>
            {visibleDays.map((day) => {
              const isToday = day === riyadhToday;
              const dayCount = (entriesByDay.get(day) ?? []).length;
              return (
                <div
                  key={day}
                  className={cn(
                    "border-s border-slate-200/70 px-3 py-3 text-center",
                    isToday && "bg-blue-50/60",
                  )}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        isToday ? "text-primary" : "text-slate-700",
                      )}
                    >
                      {t(DAY_LABEL_KEYS[day].full)}
                    </span>
                    {dayCount > 0 && (
                      <span className="rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                        {dayCount}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grid Body */}
          <div
            className="grid"
            style={{
              gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
            }}
          >
            {/* Time Axis */}
            <div className="relative bg-slate-50/40" style={{ height: `${totalHeightPx}px` }}>
              {hours.map((h, idx) => (
                <div
                  key={h}
                  className="absolute inset-x-0 border-t border-slate-100 pe-2 pt-1 text-end text-[11px] font-medium text-slate-400 tabular-nums"
                  style={{ top: `${idx * HOUR_HEIGHT_PX}px`, height: `${HOUR_HEIGHT_PX}px` }}
                  dir="ltr"
                >
                  {formatMinuteTo24h(h * 60)}
                </div>
              ))}
            </div>

            {/* Day Columns */}
            {visibleDays.map((day) => {
              const dayEntries = entriesByDay.get(day) ?? [];
              const laidOut = layoutDayEntries(dayEntries, overlapEntryIds);
              const isToday = day === riyadhToday;

              return (
                <div
                  key={day}
                  className={cn(
                    "relative border-s border-slate-200/70",
                    isToday && "bg-blue-50/20",
                  )}
                  style={{ height: `${totalHeightPx}px` }}
                >
                  {/* Hour horizontal guide lines */}
                  {hours.map((h, idx) => (
                    <div
                      key={h}
                      className="pointer-events-none absolute inset-x-0 border-t border-slate-100"
                      style={{ top: `${idx * HOUR_HEIGHT_PX}px` }}
                    />
                  ))}

                  {/* Entry Blocks */}
                  {laidOut.map(({ entry, colIndex, colCount, hasOverlap }) => {
                    const topPx = ((entry.startMinute - startHour * 60) / 60) * HOUR_HEIGHT_PX;
                    const heightPx = Math.max(
                      38,
                      ((entry.endMinute - entry.startMinute) / 60) * HOUR_HEIGHT_PX - 2,
                    );
                    const widthPct = 100 / colCount;
                    const startPct = colIndex * widthPct;
                    const palette = resolveEntryColor(
                      entry.color,
                      entry.courseCode || entry.crn || entry.courseName,
                    );
                    const isOnline = isOnlineScheduleEntry(entry);
                    const location = [entry.building, entry.room].filter(Boolean).join(" · ");
                    const hasPhysicalLocation =
                      Boolean(location) &&
                      !isOnlineScheduleEntry({
                        campus: null,
                        building: entry.building,
                        room: entry.room,
                      });
                    const nextException = (entry.exceptions ?? []).find(
                      (ex) => ex.date >= riyadhTodayIso,
                    );
                    const isCompact = heightPx < 66;

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onSelectEntry(entry)}
                        title={`${entry.courseCode ? `${entry.courseCode} — ` : ""}${entry.courseName} (${entry.startTime}–${entry.endTime})`}
                        style={{
                          top: `${topPx + 1}px`,
                          height: `${heightPx}px`,
                          insetInlineStart: `calc(${startPct}% + 3px)`,
                          width: `calc(${widthPct}% - 6px)`,
                        }}
                        className={cn(
                          "absolute z-10 flex flex-col justify-between overflow-hidden rounded-xl border p-2 text-start transition-all hover:z-20 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                          palette.bg,
                          hasOverlap ? "border-rose-400 ring-1 ring-rose-300" : palette.border,
                        )}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              dir="ltr"
                              className={cn(
                                "truncate text-[11px] font-bold tabular-nums",
                                palette.text,
                              )}
                            >
                              {entry.courseCode || entry.crn || entry.startTime}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {isOnline && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-sky-100/90 px-1 py-0.5 text-[9px] font-bold text-sky-800 border border-sky-200/80">
                                  <Laptop className="h-2.5 w-2.5" />
                                  <span>{t("sched_online_badge")}</span>
                                </span>
                              )}
                              {entry.sessionType !== "LECTURE" && (
                                <span className="rounded bg-white/90 px-1 py-0.5 text-[9px] font-bold uppercase text-slate-700 border border-slate-200/80">
                                  {t(SESSION_TYPE_KEYS[entry.sessionType].short)}
                                </span>
                              )}
                              {hasOverlap && (
                                <AlertTriangle className="h-3 w-3 text-rose-600" />
                              )}
                            </div>
                          </div>

                          <p
                            className={cn(
                              "font-semibold leading-tight",
                              palette.text,
                              isCompact ? "truncate text-[11px]" : "line-clamp-2 text-xs",
                            )}
                          >
                            {entry.courseName}
                          </p>
                          {nextException && (
                            <span
                              className={cn(
                                "inline-flex max-w-full items-center truncate rounded px-1.5 py-0.5 text-[9px] font-bold border",
                                nextException.type === "CANCELLED"
                                  ? "bg-rose-100/95 text-rose-800 border-rose-200"
                                  : "bg-amber-100/95 text-amber-800 border-amber-200",
                              )}
                            >
                              {nextException.type === "CANCELLED"
                                ? t("sched_ex_badge_cancelled")
                                : t("sched_ex_badge_online")}{" "}
                              {formatShortMonthDay(nextException.date, lang)}
                            </span>
                          )}
                        </div>

                        {!isCompact && (
                          <div className="mt-1 space-y-0.5 text-[10px] text-slate-600">
                            <div dir="ltr" className="font-medium tabular-nums truncate">
                              {entry.startTime}–{entry.endTime}
                            </div>
                            {isOnline && hasPhysicalLocation ? (
                              <div className="truncate font-medium text-slate-500">
                                <span>{t("sched_online_badge")}</span>{" "}
                                <span dir="ltr" className="text-slate-400">
                                  · ({location})
                                </span>
                              </div>
                            ) : (
                              location && (
                                <div dir="ltr" className="truncate font-medium text-slate-500">
                                  {location}
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
