"use client";

import { ChevronDown, Download, RefreshCw } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminDashboard } from "../_lib/useAdminDashboard";
import { AdminDashboardSkeleton } from "./AdminDashboardSkeleton";
import { DashboardKpiRow } from "./DashboardKpiRow";
import { ActivityOverviewCard } from "./ActivityOverviewCard";
import { NeedsActionInboxCard } from "./NeedsActionInboxCard";

export function AdminDashboard() {
  const state = useAdminDashboard();
  const { data, t, range, setRange, refreshing, reload } = state;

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
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="admin-dashboard">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight text-slate-900">{t("dashboard")}</h1>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                data-testid="dashboard-range-btn"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
              >
                <span>{range === "7d" ? t("dash_last_7_days") : t("dash_last_30_days")}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-xl">
              <DropdownMenuItem onClick={() => setRange("7d")}>
                {t("dash_last_7_days")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRange("30d")}>
                {t("dash_last_30_days")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={handleExportCsv}
            data-testid="dashboard-export-btn"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("dash_export_csv")}</span>
          </button>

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
        </div>
      </div>

      {/* 4 Calm Student KPI Cards */}
      <DashboardKpiRow state={state} data={data} />

      {/* Switchable Activity Overview Stadium Bar Chart */}
      <ActivityOverviewCard state={state} data={data} />

      {/* Unified Needs Your Action Inbox */}
      <NeedsActionInboxCard state={state} data={data} />
    </div>
  );
}
