"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActivityBucket, ActivityCategory, DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

const CATEGORY_META: Record<
  ActivityCategory,
  {
    dot?: string;
    activeGradient: string;
    inactiveBg: string;
    valueText: string;
    deltaBg: string;
    deltaText: string;
  }
> = {
  all: {
    activeGradient: "linear-gradient(180deg, #5B7BFF 0%, #3B63F6 100%)",
    inactiveBg: "#EDF1FA",
    valueText: "text-[#2563EB]",
    deltaBg: "bg-[#EFF6FF]",
    deltaText: "text-[#2563EB]",
  },
  permissions: {
    dot: "#2563EB",
    activeGradient: "linear-gradient(180deg, #4B8BFF 0%, #2563EB 100%)",
    inactiveBg: "#EBF2FF",
    valueText: "text-[#2563EB]",
    deltaBg: "bg-[#EFF6FF]",
    deltaText: "text-[#2563EB]",
  },
  documents: {
    dot: "#6366F1",
    activeGradient: "linear-gradient(180deg, #818CF8 0%, #6366F1 100%)",
    inactiveBg: "#EEF0FF",
    valueText: "text-[#4F46E5]",
    deltaBg: "bg-[#EEF2FF]",
    deltaText: "text-[#4F46E5]",
  },
  complaints: {
    dot: "#F59E0B",
    activeGradient: "linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)",
    inactiveBg: "#FEF4DD",
    valueText: "text-[#D97706]",
    deltaBg: "bg-[#FFFBEB]",
    deltaText: "text-[#D97706]",
  },
  forms: {
    dot: "#14B8A6",
    activeGradient: "linear-gradient(180deg, #2DD4BF 0%, #14B8A6 100%)",
    inactiveBg: "#E6FAF7",
    valueText: "text-[#0D9488]",
    deltaBg: "bg-[#F0FDFA]",
    deltaText: "text-[#0D9488]",
  },
};

function getBucketValue(bucket: ActivityBucket, category: ActivityCategory): number {
  return category === "all" ? bucket.total : bucket[category];
}

function formatBucketLabel(
  bucket: ActivityBucket,
  range: "7d" | "30d",
  lang: "en" | "ar",
  todayLabel: string,
): string {
  if (bucket.is_current && range === "7d") return todayLabel;
  const dt = new Date(`${bucket.end_date}T12:00:00+03:00`);
  if (range === "7d") {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
      weekday: "short",
      timeZone: "Asia/Riyadh",
    }).format(dt);
  }
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Riyadh",
  }).format(dt);
}

export function ActivityOverviewCard({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
}) {
  const { t, lang, range, setRange } = state;
  const [category, setCategory] = useState<ActivityCategory>("all");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const overview = data.activity_overview;
  const buckets = useMemo(() => overview?.buckets ?? [], [overview?.buckets]);
  const activeIdx =
    selectedIndex !== null && selectedIndex < buckets.length
      ? selectedIndex
      : Math.max(0, buckets.length - 1);
  const activeBucket = buckets[activeIdx];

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

  const activeCategoryLabel =
    category === "all"
      ? t("dash_total_activity")
      : t("dash_category_activity").replace(
          "{category}",
          tabs.find((tb) => tb.key === category)?.label ?? "",
        );

  const selectedDayLabel = activeBucket
    ? formatBucketLabel(activeBucket, range, lang, t("dash_today"))
    : t("dash_today");

  const breakdownCounts = activeBucket
    ? {
        all: activeBucket.total,
        permissions: activeBucket.permissions,
        documents: activeBucket.documents,
        complaints: activeBucket.complaints,
        forms: activeBucket.forms,
      }
    : overview?.today ?? { all: 0, permissions: 0, documents: 0, complaints: 0, forms: 0 };

  const breakdownSummaryText =
    activeBucket?.is_current && range === "7d"
      ? t("dash_today_summary").replace("{count}", String(breakdownCounts.all))
      : t("dash_selected_day_summary")
          .replace("{day}", selectedDayLabel)
          .replace("{count}", String(breakdownCounts.all));

  const deltaDisplay =
    deltaPct === null
      ? "0%"
      : `${deltaPct > 0 ? "+" : ""}${Number.isInteger(deltaPct) ? deltaPct : deltaPct.toFixed(1)}%`;

  return (
    <section
      className="rounded-[20px] border border-[#EAEFF5] bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
      data-testid="activity-overview-card"
    >
      {/* Toolbar: Title + Segmented Category Switch + Range Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            {t("dash_activity_overview")}
          </h2>

          <div
            role="tablist"
            aria-label={t("dash_activity_overview")}
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100 p-[3px]"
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
                  className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full text-xs transition-all ${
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

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-testid="activity-range-trigger"
              className="inline-flex h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/80 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              <span>{range === "7d" ? t("dash_this_week") : t("dash_last_30_days")}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={() => { setSelectedIndex(null); setRange("7d"); }}>
              {t("dash_this_week")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setSelectedIndex(null); setRange("30d"); }}>
              {t("dash_last_30_days")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Main Content: Left Summary + Right Stadium Pill Bar Chart */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr] lg:items-stretch">
        {/* Left Summary Panel */}
        <div className="flex flex-col justify-between py-1">
          <div>
            <p className="text-[13px] font-normal text-slate-500">{activeCategoryLabel}</p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <span
                className="text-[36px] font-bold leading-none tracking-tight text-slate-900 tabular-nums"
                data-testid="activity-total-value"
              >
                {totalForCategory}
              </span>
              <span
                className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold tabular-nums ${meta.deltaBg} ${meta.deltaText}`}
              >
                {deltaDisplay}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">{breakdownSummaryText}</p>
          </div>

          {/* Quiet 2x2 Breakdown for Selected Day */}
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5">
            {(
              [
                ["permissions", t("permissions"), CATEGORY_META.permissions.dot!, breakdownCounts.permissions],
                ["documents", t("documents"), CATEGORY_META.documents.dot!, breakdownCounts.documents],
                ["complaints", t("complaints"), CATEGORY_META.complaints.dot!, breakdownCounts.complaints],
                ["forms", t("forms"), CATEGORY_META.forms.dot!, breakdownCounts.forms],
              ] as const
            ).map(([key, label, dot, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(category === key ? "all" : key)}
                className={`flex items-center justify-between gap-2 rounded-lg px-1 py-0.5 text-start transition-colors hover:bg-slate-50 ${
                  category === key ? "bg-slate-50" : ""
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: dot }}
                  />
                  <span className="truncate text-xs text-slate-500">{label}</span>
                </span>
                <span className="text-xs font-semibold text-slate-900 tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Nested Stadium Bar Chart Well */}
        <div className="flex min-h-[204px] flex-col justify-end rounded-[18px] border border-slate-100 bg-[#FAFBFD] px-3 pt-6 pb-4 sm:px-6">
          <div className="grid grid-cols-7 items-end gap-2 sm:gap-4">
            {buckets.map((bucket, idx) => {
              const val = getBucketValue(bucket, category);
              const isSelected = idx === activeIdx;
              const label = formatBucketLabel(bucket, range, lang, t("dash_today"));
              // True stadium capsule proportions: min height 44px (pill/circle) up to 124px
              const heightPx =
                val <= 0
                  ? 44
                  : Math.round(44 + (val / maxBarValue) * 80);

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
                    className={`mb-2 h-4 text-[11.5px] font-bold tabular-nums transition-opacity ${
                      isSelected
                        ? `opacity-100 ${meta.valueText}`
                        : "opacity-0 text-slate-500 group-hover:opacity-100"
                    }`}
                  >
                    {val}
                  </span>

                  <div className="flex h-[126px] w-full items-end justify-center">
                    <div
                      className="w-9 sm:w-[48px] md:w-[52px] rounded-full transition-all duration-300 group-hover:brightness-95"
                      style={{
                        height: `${heightPx}px`,
                        background: isSelected ? meta.activeGradient : meta.inactiveBg,
                      }}
                    />
                  </div>

                  <span
                    className={`mt-2.5 text-xs transition-colors ${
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
        </div>
      </div>
    </section>
  );
}
