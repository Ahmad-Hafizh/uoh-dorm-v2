"use client";

import { useMemo, useState } from "react";
import { ActivityBucket, ActivityCategory, DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

const CATEGORY_META: Record<
  ActivityCategory,
  {
    dot?: string;
    activeGradient: string;
    inactiveBg: string;
    valueText: string;
  }
> = {
  all: {
    activeGradient: "linear-gradient(180deg, #5B7BFF 0%, #3B63F6 100%)",
    inactiveBg: "#EDF1FA",
    valueText: "text-[#2563EB]",
  },
  permissions: {
    dot: "#2563EB",
    activeGradient: "linear-gradient(180deg, #4B8BFF 0%, #2563EB 100%)",
    inactiveBg: "#EBF2FF",
    valueText: "text-[#2563EB]",
  },
  documents: {
    dot: "#6366F1",
    activeGradient: "linear-gradient(180deg, #818CF8 0%, #6366F1 100%)",
    inactiveBg: "#EEF0FF",
    valueText: "text-[#4F46E5]",
  },
  complaints: {
    dot: "#F59E0B",
    activeGradient: "linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)",
    inactiveBg: "#FEF4DD",
    valueText: "text-[#D97706]",
  },
  forms: {
    dot: "#14B8A6",
    activeGradient: "linear-gradient(180deg, #2DD4BF 0%, #14B8A6 100%)",
    inactiveBg: "#E6FAF7",
    valueText: "text-[#0D9488]",
  },
};

function getBucketValue(bucket: ActivityBucket, category: ActivityCategory): number {
  return category === "all" ? bucket.total : bucket[category];
}

function formatBucketLabel(
  bucket: ActivityBucket,
  range: "1d" | "7d" | "30d" | "1y",
  lang: "en" | "ar",
  todayLabel: string,
): string {
  if (range === "1d") return bucket.label ?? bucket.date.slice(11, 16);
  if (bucket.is_current && range === "7d") return todayLabel;
  const dt = new Date(`${bucket.end_date}T12:00:00+03:00`);
  if (range === "7d") {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
      weekday: "short",
      timeZone: "Asia/Riyadh",
    }).format(dt);
  }
  if (range === "1y") {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
      month: "short",
      timeZone: "Asia/Riyadh",
    }).format(dt);
  }
  return String(Number(bucket.end_date.slice(8, 10)));
}

export function ActivityOverviewCard({
  state,
  data,
  className = "",
}: {
  state: AdminDashboardState;
  data: DashboardData;
  className?: string;
}) {
  const { t, lang, range } = state;
  const [category, setCategory] = useState<ActivityCategory>("all");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const overview = data.activity_overview;
  const buckets = useMemo(() => overview?.buckets ?? [], [overview?.buckets]);
  const defaultIdx = useMemo(() => {
    const cur = buckets.findIndex((b) => b.is_current);
    return cur >= 0 ? cur : Math.max(0, buckets.length - 1);
  }, [buckets]);
  const activeIdx =
    selectedIndex !== null && selectedIndex < buckets.length ? selectedIndex : defaultIdx;
  const isMonthView = range === "30d" && buckets.length > 12;
  const isYearView = range === "1y";
  const isTodayView = range === "1d";

  const meta = CATEGORY_META[category];

  const tabs: { key: ActivityCategory; label: string; dot?: string }[] = [
    { key: "all", label: t("dash_all") },
    { key: "permissions", label: t("permissions"), dot: CATEGORY_META.permissions.dot },
    { key: "documents", label: t("documents"), dot: CATEGORY_META.documents.dot },
    { key: "complaints", label: t("complaints"), dot: CATEGORY_META.complaints.dot },
    { key: "forms", label: t("forms"), dot: CATEGORY_META.forms.dot },
  ];

  const maxBarValue = useMemo(() => {
    const vals = buckets.map((b) => getBucketValue(b, category));
    return Math.max(1, ...vals);
  }, [buckets, category]);

  const totalForCategory = overview?.totals?.[category] ?? 0;
  const deltaPct = overview?.delta_pct?.[category] ?? 0;

  const metricLabel =
    category === "all"
      ? range === "1d"
        ? lang === "ar"
          ? "نشاط اليوم"
          : "Today's activity"
        : range === "7d"
          ? lang === "ar"
            ? "النشاط الأسبوعي"
            : "Weekly activity"
          : range === "30d"
            ? lang === "ar"
              ? "النشاط الشهري"
              : "Monthly activity"
            : lang === "ar"
              ? "النشاط السنوي"
              : "Yearly activity"
      : t("dash_category_activity").replace(
          "{category}",
          tabs.find((tb) => tb.key === category)?.label ?? "",
        );

  const deltaDisplay =
    deltaPct === null
      ? "0%"
      : `${deltaPct > 0 ? "+" : ""}${Number.isInteger(deltaPct) ? deltaPct : deltaPct.toFixed(1)}%`;

  const isPositiveDelta = (deltaPct ?? 0) >= 0;

  return (
    <section
      className={`flex flex-col rounded-card border border-[#EAEFF5] bg-white p-4 sm:p-6 shadow-card ${className}`}
      data-testid="activity-overview-card"
    >
      {/* Header: Title + Segmented Category Switch */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
        <h2 className="text-lg sm:text-base font-bold text-slate-900 tracking-tight">
          {t("dash_activity_overview")}
        </h2>

        <div
          role="tablist"
          aria-label={t("dash_activity_overview")}
          className="flex w-full sm:w-auto flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-slate-100 p-1 sm:p-[0.1875rem]"
        >
          {tabs.map((tab) => {
            const isActive = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setCategory(tab.key)}
                data-testid={`activity-tab-${tab.key}`}
                className={`inline-flex h-8 sm:h-7 shrink-0 items-center gap-1.5 rounded-full text-sm sm:text-xs transition-all ${
                  isActive
                    ? "bg-white px-3.5 font-semibold text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                    : "px-3 font-normal text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.dot && (
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: tab.dot }}
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Spacious Nested Stadium Bar Chart Well (Weekly activity stat inside top-left + full-width bars) */}
      <div className="mt-4 flex flex-1 flex-col justify-between rounded-2xl sm:rounded-[1.125rem] border border-slate-100 bg-[#FAFBFD] px-3.5 py-3.5 sm:px-6 sm:py-4">
        {/* Top-left inline summary */}
        <div>
          <p className="text-sm sm:text-xs font-normal text-slate-500">{metricLabel}</p>
          <div className="mt-1 flex items-center gap-2.5">
            <span
              className="text-[2.25rem] sm:text-[2rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums"
              data-testid="activity-total-value"
            >
              {totalForCategory}
            </span>
            <span
              className={`inline-flex h-6 items-center rounded-md px-2 text-sm sm:text-xs font-semibold tabular-nums ${
                isPositiveDelta
                  ? "bg-[#ECFDF5] text-[#059669]"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {deltaDisplay}
            </span>
          </div>
        </div>

        {/* Stadium Bars: widen the bars to fill the chart instead of widening gaps */}
        {isMonthView ? (
          <div className="mt-4 flex items-end gap-1 sm:gap-1.5 overflow-x-auto pb-0.5">
            {buckets.map((bucket, idx) => {
              const val = getBucketValue(bucket, category);
              const isSelected = idx === activeIdx;
              const dayNum = Number(bucket.end_date.slice(8, 10));
              const showTick =
                isSelected ||
                dayNum === 1 ||
                dayNum % 5 === 0 ||
                idx === buckets.length - 1;
              const heightPx = val <= 0 ? 14 : Math.round(18 + (val / maxBarValue) * 106);

              return (
                <button
                  key={bucket.date}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`${bucket.date}: ${val}`}
                  title={`${bucket.date}: ${val}`}
                  data-testid={`activity-bar-${idx}`}
                  className="group flex min-w-[0.75rem] flex-1 flex-col items-center focus-visible:outline-none"
                >
                  <span
                    className={`mb-1 h-4 text-[0.625rem] tabular-nums transition-opacity ${
                      isSelected
                        ? `opacity-100 font-bold ${meta.valueText}`
                        : "opacity-0 font-semibold text-slate-500 group-hover:opacity-100"
                    }`}
                  >
                    {val}
                  </span>

                  <div className="flex h-[7.875rem] w-full items-end justify-center">
                    <div
                      className="w-full rounded-full transition-all duration-300 group-hover:brightness-95"
                      style={{
                        height: `${(heightPx / 16).toFixed(3)}rem`,
                        background: isSelected ? meta.activeGradient : meta.inactiveBg,
                      }}
                    />
                  </div>

                  <span
                    className={`mt-2 h-4 text-[0.625rem] tabular-nums transition-colors ${
                      isSelected
                        ? "font-bold text-slate-900"
                        : showTick
                          ? "font-normal text-slate-500 group-hover:text-slate-700"
                          : "text-transparent group-hover:text-slate-500"
                    }`}
                  >
                    {dayNum}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className={`mt-4 grid items-end ${
              isYearView
                ? "grid-cols-12 gap-1 sm:gap-2"
                : isTodayView
                  ? "grid-cols-8 gap-1.5 sm:gap-2.5"
                  : "grid-cols-7 gap-1.5 sm:gap-3"
            }`}
          >
            {buckets.map((bucket, idx) => {
              const val = getBucketValue(bucket, category);
              const isSelected = idx === activeIdx;
              const label = formatBucketLabel(bucket, range, lang, t("dash_today"));
              const minH = isYearView ? 24 : 38;
              const heightPx =
                val <= 0 ? minH : Math.round(minH + (val / maxBarValue) * (124 - minH));

              return (
                <button
                  key={bucket.date}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`${label}: ${val}`}
                  data-testid={`activity-bar-${idx}`}
                  className="group flex flex-col items-center focus-visible:outline-none"
                >
                  <span
                    className={`mb-1.5 tabular-nums transition-colors ${
                      isYearView ? "text-[0.65625rem]" : "text-xs"
                    } ${
                      isSelected
                        ? `font-bold ${meta.valueText}`
                        : "font-semibold text-slate-500 group-hover:text-slate-700"
                    }`}
                  >
                    {val}
                  </span>

                  <div className="flex h-[7.875rem] w-full items-end justify-center">
                    <div
                      className={`w-full transition-all duration-300 group-hover:brightness-95 ${
                        isYearView
                          ? "rounded-[0.625rem] sm:rounded-[0.875rem]"
                          : isTodayView
                            ? "rounded-[0.75rem] sm:rounded-[1.125rem]"
                            : "rounded-[0.875rem] sm:rounded-card"
                      }`}
                      style={{
                        height: `${(heightPx / 16).toFixed(3)}rem`,
                        background: isSelected ? meta.activeGradient : meta.inactiveBg,
                      }}
                    />
                  </div>

                  <span
                    className={`mt-2 transition-colors ${
                      isYearView ? "text-[0.6875rem]" : "text-xs"
                    } ${
                      isSelected
                        ? "font-bold text-slate-900"
                        : "font-normal text-slate-500 group-hover:text-slate-700"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
