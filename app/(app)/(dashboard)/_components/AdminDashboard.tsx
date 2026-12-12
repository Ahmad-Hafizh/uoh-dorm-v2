"use client";

import { AlertTriangle, ChevronDown, Download, RefreshCw } from "lucide-react";
import { CardBlock } from "@/components/shared/PageSkeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { useAdminDashboard } from "../_lib/useAdminDashboard";
import { AdminDashboardSkeleton } from "./AdminDashboardSkeleton";
import { DashboardKpiRow } from "./DashboardKpiRow";
import { ActivityOverviewCard } from "./ActivityOverviewCard";
import { TaskProgressCard } from "./TaskProgressCard";
import { NeedsActionInboxCard } from "./NeedsActionInboxCard";
import { AdminTransportSummaryCard } from "./AdminTransportSummaryCard";

export function AdminDashboard() {
  const { hasAnyScope } = useAuth();
  const state = useAdminDashboard();
  const { data, t, range, setRange, refreshing, reload } = state;
  const canExport = hasAnyScope(["students:export", "documents:export"]);

  if (state.error && !data) {
    return (
      <div
        className="w-full flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-10 text-center"
        data-testid="admin-dashboard-error"
      >
        <AlertTriangle className="mb-3 h-8 w-8 text-rose-500" />
        <h2 className="text-base font-semibold text-slate-900">
          {state.lang === "ar"
            ? "تعذر تحميل بيانات لوحة التحكم"
            : "Failed to load dashboard data"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {state.lang === "ar"
            ? "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى."
            : "Something went wrong while connecting to the server. Please try again."}
        </p>
        <button
          type="button"
          onClick={() => void reload()}
          disabled={refreshing}
          data-testid="dashboard-retry-btn"
          className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>{state.lang === "ar" ? "إعادة المحاولة" : "Retry"}</span>
        </button>
      </div>
    );
  }

  if (!data) return <AdminDashboardSkeleton />;

  const handleExportCsv = () => {
    const rows: string[][] = [
      ["Date", "Permissions", "Documents", "Complaints", "Forms", "Total"],
      ...(data.activity_overview?.buckets ?? []).map((b) => [
        b.start_date === b.end_date ? b.end_date : `${b.start_date}..${b.end_date}`,
        String(b.permissions),
        String(b.documents),
        String(b.complaints),
        String(b.forms),
        String(b.total),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uoh-dorm-activity-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full space-y-5" data-testid="admin-dashboard">
      {/* Header Row: Title + Single Timeframe Pill + Refresh + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] sm:text-2xl font-bold tracking-tight text-slate-900">
          {t("dashboard")}
        </h1>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                data-testid="dashboard-range-btn"
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-sm sm:text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
              >
                <span>
                  {range === "1d"
                    ? t("dash_today")
                    : range === "7d"
                      ? t("dash_this_week")
                      : range === "30d"
                        ? t("dash_last_30_days")
                        : t("dash_this_year")}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-xl">
              <DropdownMenuItem onClick={() => setRange("1d")}>
                {t("dash_today")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRange("7d")}>
                {t("dash_this_week")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRange("30d")}>
                {t("dash_last_30_days")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRange("1y")}>
                {t("dash_this_year")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={() => void reload()}
            title={t("dash_refresh")}
            aria-label={t("dash_refresh")}
            data-testid="dashboard-refresh-btn"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>

          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              title={t("dash_export_csv")}
              aria-label={t("dash_export_csv")}
              data-testid="dashboard-export-btn"
              className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Unified Bento Grid: 2 cols on mobile/tablet, 4 cols on xl desktop (Inside Dorm aligns straight over Task Progress) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <DashboardKpiRow state={state} data={data} />

      {/* Schedule Compliance & Today's Bus Demand Summary */}
      {data.schedule_summary && (
        <div className="col-span-full">
          <AdminTransportSummaryCard summary={data.schedule_summary} />
        </div>
      )}
        {state.rangeLoading || refreshing ? (
          <>
            <CardBlock className="col-span-2 xl:col-span-3 h-[19.375rem] rounded-card" />
            <CardBlock className="col-span-2 xl:col-span-1 h-[19.375rem] rounded-card" />
          </>
        ) : (
          <>
            <ActivityOverviewCard
              state={state}
              data={data}
              className="col-span-2 xl:col-span-3"
            />
            <TaskProgressCard
              state={state}
              data={data}
              className="col-span-2 xl:col-span-1"
            />
          </>
        )}

        <NeedsActionInboxCard
          state={state}
          data={data}
          className="col-span-2 xl:col-span-4"
        />
      </div>
    </div>
  );
}
