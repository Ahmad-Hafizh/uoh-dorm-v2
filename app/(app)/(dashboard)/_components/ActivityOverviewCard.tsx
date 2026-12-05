"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActivityBucket, ActivityCategory, DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

const CATEGORY_META: Record<
  ActivityCategory,
  {
    dotClass?: string;
    activeBarClass: string;
    inactiveBarClass: string;
    valueText: string;
    deltaBg: string;
    deltaText: string;
  }
> = {
  all: {
    activeBarClass: "bg-gradient-to-b from-blue-400 to-primary",
    inactiveBarClass: "bg-slate-200/80",
    valueText: "text-primary",
    deltaBg: "bg-blue-50",
    deltaText: "text-primary",
  },
  permissions: {
    dotClass: "bg-primary",
    activeBarClass: "bg-gradient-to-b from-blue-400 to-primary",
    inactiveBarClass: "bg-blue-100/80",
    valueText: "text-primary",
    deltaBg: "bg-blue-50",
    deltaText: "text-primary",
  },
  documents: {
    dotClass: "bg-sky-500",
    activeBarClass: "bg-gradient-to-b from-sky-400 to-sky-600",
    inactiveBarClass: "bg-sky-100/80",
    valueText: "text-sky-600",
    deltaBg: "bg-sky-50",
    deltaText: "text-sky-700",
  },
  complaints: {
    dotClass: "bg-amber-500",
    activeBarClass: "bg-gradient-to-b from-amber-400 to-amber-500",
    inactiveBarClass: "bg-amber-100/80",
    valueText: "text-amber-600",
    deltaBg: "bg-amber-50",
    deltaText: "text-amber-700",
  },
  forms: {
    dotClass: "bg-emerald-500",
    activeBarClass: "bg-gradient-to-b from-emerald-400 to-emerald-600",
    inactiveBarClass: "bg-emerald-100/80",
    valueText: "text-emerald-600",
    deltaBg: "bg-emerald-50",
    deltaText: "text-emerald-700",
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

  const tabs: { key: ActivityCategory; label: string; dotClass?: string }[] = [
    { key: "all", label: t("dash_all") },
    { key: "permissions", label: t("permissions"), dotClass: CATEGORY_META.permissions.dotClass },
    { key: "documents", label: t("documents"), dotClass: CATEGORY_META.documents.dotClass },
    { key: "complaints", label: t("complaints"), dotClass: CATEGORY_META.complaints.dotClass },
    { key: "forms", label: t("forms"), dotClass: CATEGORY_META.forms.dotClass },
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
      className="rounded-card border border-border-subtle bg-white p-4 sm:p-6 shadow-card"
      data-testid="activity-overview-card"
    >
      {/* Toolbar: Title + Segmented Category Switch + Range Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0 max-w-full">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            {t("dash_activity_overview")}
          </h2>

          <Tabs
            value={category}
            onValueChange={(value) => setCategory(value as ActivityCategory)}
            className="max-w-full"
          >
            <TabsList variant="pill" aria-label={t("dash_activity_overview")}>
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.key}
                  value={tab.key}
                  data-testid={`activity-tab-${tab.key}`}
                  className="min-h-9 sm:h-7"
                >
                  {tab.dotClass && (
                    <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${tab.dotClass}`} />
                  )}
                  <span>{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="pillSecondary"
              data-testid="activity-range-trigger"
              className="gap-1.5 bg-slate-50/80 hover:bg-slate-100"
            >
              <span>{range === "7d" ? t("dash_this_week") : t("dash_last_30_days")}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-2xl">
            <DropdownMenuItem
              onClick={() => {
                setSelectedIndex(null);
                setRange("7d");
              }}
            >
              {t("dash_this_week")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setSelectedIndex(null);
                setRange("30d");
              }}
            >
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
            <p className="text-[13px] font-medium text-slate-500">{activeCategoryLabel}</p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <span
                className="text-[28px] sm:text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums"
                data-testid="activity-total-value"
              >
                {totalForCategory}
              </span>
              <span
                dir="ltr"
                className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold tabular-nums ${meta.deltaBg} ${meta.deltaText}`}
              >
                {deltaDisplay}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">{breakdownSummaryText}</p>
          </div>

          {/* Quiet 2x2 Breakdown for Selected Day */}
          <div className="mt-5 grid grid-cols-2 gap-x-2 gap-y-1.5 border-t border-slate-100 pt-3.5">
            {(
              [
                [
                  "permissions",
                  t("permissions"),
                  CATEGORY_META.permissions.dotClass!,
                  breakdownCounts.permissions,
                ],
                [
                  "documents",
                  t("documents"),
                  CATEGORY_META.documents.dotClass!,
                  breakdownCounts.documents,
                ],
                [
                  "complaints",
                  t("complaints"),
                  CATEGORY_META.complaints.dotClass!,
                  breakdownCounts.complaints,
                ],
                ["forms", t("forms"), CATEGORY_META.forms.dotClass!, breakdownCounts.forms],
              ] as const
            ).map(([key, label, dotClass, count]) => (
              <Button
                key={key}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCategory(category === key ? "all" : key)}
                className={`justify-between gap-2 px-2 py-1 text-start font-normal hover:bg-slate-50 ${
                  category === key ? "bg-slate-100/80" : ""
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
                  <span className="truncate text-xs text-slate-600">{label}</span>
                </span>
                <span className="text-xs font-semibold text-slate-900 tabular-nums">{count}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Right Nested Stadium Bar Chart Well */}
        <div className="flex flex-col justify-end rounded-2xl border border-border-subtle bg-slate-50/40 p-4 sm:px-6 sm:py-5">
          <div className="grid grid-cols-7 items-end gap-1.5 sm:gap-3">
            {buckets.map((bucket, idx) => {
              const val = getBucketValue(bucket, category);
              const isSelected = idx === activeIdx;
              const label = formatBucketLabel(bucket, range, lang, t("dash_today"));
              const heightPct = val > 0 ? Math.min(100, Math.round(30 + (val / maxBarValue) * 70)) : 0;

              return (
                <Button
                  key={bucket.date}
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`${label}: ${val}`}
                  data-testid={`activity-bar-${idx}`}
                  className="group flex h-auto min-h-0 sm:h-auto w-full min-w-0 flex-col items-center justify-end gap-1.5 rounded-lg p-0 px-0 py-0 hover:bg-transparent focus-visible:ring-2"
                >
                  <span
                    className={`flex h-4 items-center justify-center text-[11px] font-semibold leading-none tabular-nums transition-opacity ${
                      val > 0 || isSelected
                        ? isSelected
                          ? `opacity-100 ${meta.valueText}`
                          : "opacity-100 text-slate-500"
                        : "opacity-0 text-slate-400 group-hover:opacity-100"
                    }`}
                  >
                    {val}
                  </span>

                  <div className="flex h-[120px] sm:h-[140px] w-full items-end justify-center">
                    {val <= 0 ? (
                      <div
                        className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full transition-all duration-300 group-hover:brightness-95 ${
                          isSelected ? meta.activeBarClass : "bg-slate-100"
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-6 sm:w-8 md:w-10 rounded-full transition-all duration-300 group-hover:brightness-95 ${
                          isSelected ? meta.activeBarClass : meta.inactiveBarClass
                        }`}
                        style={{
                          height: `${heightPct}%`,
                          minHeight: "36px",
                          maxHeight: "100%",
                        }}
                      />
                    )}
                  </div>

                  <span
                    className={`max-w-full truncate text-[11px] leading-tight transition-colors ${
                      isSelected
                        ? "font-semibold text-slate-900"
                        : "font-medium text-slate-500 group-hover:text-slate-700"
                    }`}
                  >
                    {label}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
