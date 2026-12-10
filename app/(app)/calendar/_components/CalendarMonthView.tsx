"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import type { AcademicCalendarEventDto } from "@/lib/server/calendar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL_KEY,
  CATEGORY_STYLE,
  formatGregorianDate,
  formatMonthGroupLabel,
  isExternalHttpsUrl,
} from "../_lib/calendar-ui";

interface CalendarMonthViewProps {
  events: readonly AcademicCalendarEventDto[];
  todayDate: string;
  isStudent: boolean;
}

const WEEKDAY_KEYS = [
  "sched_day_sun",
  "sched_day_mon",
  "sched_day_tue",
  "sched_day_wed",
  "sched_day_thu",
  "sched_day_fri",
  "sched_day_sat",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function buildMonthGrid(year: number, month: number): Array<{ iso: string; inMonth: boolean }> {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const startDow = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: Array<{ iso: string; inMonth: boolean }> = [];
  // Leading days from previous month
  for (let i = startDow - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(year, month - 1, -i));
    cells.push({
      iso: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`,
      inMonth: false,
    });
  }
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: `${year}-${pad2(month)}-${pad2(d)}`,
      inMonth: true,
    });
  }
  // Trailing days to complete 7-col rows
  const remainder = cells.length % 7;
  if (remainder > 0) {
    const trailing = 7 - remainder;
    for (let d = 1; d <= trailing; d++) {
      const dt = new Date(Date.UTC(year, month, d));
      cells.push({
        iso: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`,
        inMonth: false,
      });
    }
  }
  return cells;
}

export function CalendarMonthView({ events, todayDate, isStudent }: CalendarMonthViewProps) {
  const { t, lang } = useI18n();

  const initialAnchor = useMemo(() => {
    const upcoming = events.find((e) => e.endDate >= todayDate);
    const base = upcoming?.startDate || todayDate;
    const [y, m] = base.split("-").map(Number);
    return { year: y || 2026, month: m || 1 };
  }, [events, todayDate]);

  const [cursor, setCursor] = useState(initialAnchor);
  const [selectedIso, setSelectedIso] = useState<string>(todayDate);

  const monthKey = `${cursor.year}-${pad2(cursor.month)}`;
  const gridCells = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  // Map each visible grid cell date -> events covering that date
  const eventsByDate = useMemo(() => {
    const map = new Map<string, AcademicCalendarEventDto[]>();
    for (const cell of gridCells) {
      const matching = events.filter((ev) => cell.iso >= ev.startDate && cell.iso <= ev.endDate);
      if (matching.length > 0) {
        map.set(cell.iso, matching);
      }
    }
    return map;
  }, [events, gridCells]);

  const selectedDayEvents = useMemo(
    () => events.filter((ev) => selectedIso >= ev.startDate && selectedIso <= ev.endDate),
    [events, selectedIso],
  );

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.month - 1 + delta, 1));
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1 };
    });
  };

  const jumpToday = () => {
    const [y, m] = todayDate.split("-").map(Number);
    setCursor({ year: y, month: m });
    setSelectedIso(todayDate);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" data-testid="calendar-month-view">
      {/* Month Grid (Saudi Sun..Sat week) */}
      <Card className="lg:col-span-8 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 pb-4">
          <h2 className="type-section-title font-bold text-slate-900">
            {formatMonthGroupLabel(monthKey, lang)}
          </h2>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="pillSecondary"
              size="sm"
              onClick={jumpToday}
              className="h-8 px-3 text-xs"
            >
              {t("cal_today_btn")}
            </Button>
            <Button
              type="button"
              variant="pillSecondary"
              size="icon"
              shape="pill"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="h-8 w-8"
            >
              <ChevronLeft className="h-4 w-4 rtl-flip" />
            </Button>
            <Button
              type="button"
              variant="pillSecondary"
              size="icon"
              shape="pill"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="h-8 w-8"
            >
              <ChevronRight className="h-4 w-4 rtl-flip" />
            </Button>
          </div>
        </div>

        {/* Weekday header (Sun..Sat) */}
        <div className="grid grid-cols-7 gap-1 pb-2 text-center">
          {WEEKDAY_KEYS.map((key, idx) => (
            <div
              key={key}
              className={cn(
                "text-xs font-semibold py-1",
                idx === 5 || idx === 6 ? "text-slate-400" : "text-slate-600",
              )}
            >
              {t(key)}
            </div>
          ))}
        </div>

        {/* Date cells */}
        <div className="grid grid-cols-7 gap-1">
          {gridCells.map((cell) => {
            const dayEvents = eventsByDate.get(cell.iso) ?? [];
            const isToday = cell.iso === todayDate;
            const isSelected = cell.iso === selectedIso;
            const dayNumber = Number(cell.iso.slice(8, 10));
            const uniqueCategories = [...new Set(dayEvents.map((e) => e.category))].slice(0, 4);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedIso(cell.iso)}
                className={cn(
                  "flex min-h-[3.25rem] sm:min-h-[4rem] flex-col items-center justify-between rounded-lg border p-1.5 transition-colors text-center",
                  isSelected
                    ? "border-primary bg-blue-50/70 shadow-xs"
                    : isToday
                      ? "border-blue-200 bg-blue-50/30"
                      : "border-transparent hover:border-slate-200 hover:bg-slate-50/80",
                  !cell.inMonth && "opacity-40",
                )}
                data-testid={`calendar-month-cell-${cell.iso}`}
              >
                <span
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full text-xs font-semibold tabular-nums",
                    isToday
                      ? "bg-primary text-white"
                      : isSelected
                        ? "text-primary font-bold"
                        : "text-slate-800",
                  )}
                >
                  {dayNumber}
                </span>

                <div className="flex flex-wrap items-center justify-center gap-1 pt-1">
                  {uniqueCategories.map((cat) => (
                    <span
                      key={cat}
                      className={cn("h-1.5 w-1.5 rounded-full", CATEGORY_STYLE[cat].dot)}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Selected Day Panel */}
      <Card className="lg:col-span-4 p-4 sm:p-5 flex flex-col gap-3">
        <div className="border-b border-slate-100 pb-3 text-start">
          <p className="type-meta text-slate-500">{t("cal_select_day_hint")}</p>
          <h3 className="type-section-title font-bold text-slate-900 mt-0.5 tabular-nums">
            {formatGregorianDate(selectedIso, lang, true)}
          </h3>
        </div>

        {selectedDayEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-8 px-4 text-center">
            <p className="text-xs font-medium text-slate-500">{t("cal_no_events_day")}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedDayEvents.map((ev) => {
              const title = lang === "ar" ? ev.titleAr || ev.titleEn : ev.titleEn || ev.titleAr;
              const desc =
                lang === "ar"
                  ? ev.descriptionAr || ev.descriptionEn
                  : ev.descriptionEn || ev.descriptionAr;
              const catStyle = CATEGORY_STYLE[ev.category];
              const hijriText = lang === "ar" ? ev.hijriRangeAr : ev.hijriRangeEn;
              const actionLabel =
                lang === "ar"
                  ? ev.actionLabelAr || ev.actionLabelEn || t("cal_open_link")
                  : ev.actionLabelEn || ev.actionLabelAr || t("cal_open_link");

              return (
                <div
                  key={ev.id}
                  className={cn(
                    "rounded-2xl border border-slate-200/80 border-s-4 bg-white p-3.5 space-y-2 text-start",
                    catStyle.accentBorder,
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 type-badge font-semibold",
                        catStyle.badge,
                      )}
                    >
                      {t(CATEGORY_LABEL_KEY[ev.category])}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-slate-900 leading-snug">{title}</p>
                  <p className="type-meta text-slate-500">{hijriText}</p>
                  {desc && <p className="text-xs text-slate-600 line-clamp-3">{desc}</p>}
                  {ev.location && (
                    <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{ev.location}</span>
                    </p>
                  )}

                  {ev.linkedFormId ? (
                    isStudent && ev.hasSubmittedLinkedForm ? (
                      <div className="pt-1">
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t("cal_registered_badge")}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <Button asChild size="sm" variant="pillPrimary" className="gap-1.5">
                          <Link href={`/f/${ev.linkedFormId}`}>
                            <span>{t("cal_register_now")}</span>
                            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                          </Link>
                        </Button>
                      </div>
                    )
                  ) : ev.actionUrl ? (
                    <div className="pt-1">
                      {isExternalHttpsUrl(ev.actionUrl) ? (
                        <Button asChild size="sm" variant="pillSecondary" className="gap-1.5">
                          <a href={ev.actionUrl} target="_blank" rel="noopener noreferrer">
                            <span>{actionLabel}</span>
                            <ExternalLink className="h-3.5 w-3.5 rtl-flip" />
                          </a>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="pillSecondary" className="gap-1.5">
                          <Link href={ev.actionUrl}>
                            <span>{actionLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
