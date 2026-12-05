"use client";

import { ChevronDown, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAdminDashboard } from "../_lib/useAdminDashboard";
import { AdminDashboardSkeleton } from "./AdminDashboardSkeleton";
import { DashboardKpiRow } from "./DashboardKpiRow";
import { ActivityOverviewCard } from "./ActivityOverviewCard";
import { NeedsActionInboxCard } from "./NeedsActionInboxCard";

export function AdminDashboard() {
  const state = useAdminDashboard();
  const { data, t, range, setRange, refreshing, reload } = state;

  if (state.error && !data) {
    return (
      <div className="mx-auto max-w-[1200px]" data-testid="admin-dashboard-error">
        <ErrorState
          title={t("dash_load_error_title")}
          message={t("dash_load_error_desc")}
          onRetry={() => void reload()}
          retrying={refreshing}
        />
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
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="admin-dashboard">
      {/* Header Row */}
      <PageHeader
        title={t("dashboard")}
        actions={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="pillSecondary"
                  data-testid="dashboard-range-btn"
                  className="gap-1.5"
                >
                  <span>{range === "7d" ? t("dash_last_7_days") : t("dash_last_30_days")}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 rounded-2xl">
                <DropdownMenuItem onClick={() => setRange("7d")}>
                  {t("dash_last_7_days")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setRange("30d")}>
                  {t("dash_last_30_days")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="pillSecondary"
              onClick={handleExportCsv}
              data-testid="dashboard-export-btn"
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>{t("dash_export_csv")}</span>
            </Button>

            <Button
              type="button"
              variant="pillSecondary"
              size="icon"
              shape="pill"
              onClick={() => void reload()}
              title={t("dash_refresh")}
              aria-label={t("dash_refresh")}
              data-testid="dashboard-refresh-btn"
              className="text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* 4 Calm Student KPI Cards */}
      <DashboardKpiRow state={state} data={data} />

      {/* Switchable Activity Overview Stadium Bar Chart */}
      <ActivityOverviewCard state={state} data={data} />

      {/* Unified Needs Your Action Inbox */}
      <NeedsActionInboxCard state={state} data={data} />
    </div>
  );
}
