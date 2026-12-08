"use client";

import { AlertTriangle, CheckCircle2, Inbox, UserMinus } from "lucide-react";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsKpiRow({ state }: { state: ComplaintsPageState }) {
  const { isStaff, t, staffStats, kpiFilter, statusFilter, toggleKpiFilter } = state;
  if (!isStaff) return null;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      data-testid="complaints-kpi-row"
    >
      {/* Open Tickets (with 2-line pending / in progress breakdown beside count) */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("OPEN")}
        data-testid="kpi-open-tickets"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "OPEN" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Inbox className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {t("complaints_kpi_open")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3.5">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {staffStats.open}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums">
            <span>
              {t("complaints_sub_pending").replace("{count}", String(staffStats.pending))}
            </span>
            <span>
              {t("complaints_sub_in_progress").replace("{count}", String(staffStats.inProgress))}
            </span>
          </div>
        </div>
      </button>

      {/* Urgent & High (with 2-line urgent / high breakdown beside count) */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("URGENT_HIGH")}
        data-testid="kpi-urgent-high"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "URGENT_HIGH" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {t("complaints_kpi_urgent_high")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3.5">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {staffStats.urgentHigh}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums">
            <span>
              {t("complaints_sub_urgent").replace("{count}", String(staffStats.urgent))}
            </span>
            <span>{t("complaints_sub_high").replace("{count}", String(staffStats.high))}</span>
          </div>
        </div>
      </button>

      {/* Unassigned */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("UNASSIGNED")}
        data-testid="kpi-unassigned"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "UNASSIGNED" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <UserMinus className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {t("complaints_kpi_unassigned")}
          </span>
        </div>
        <div className="mt-3.5 type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
          {staffStats.unassigned}
        </div>
      </button>

      {/* Resolved (Month) */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("RESOLVED")}
        data-testid="kpi-resolved-month"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          statusFilter === "RESOLVED" && kpiFilter === "NONE" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {t("complaints_kpi_resolved_month")}
          </span>
        </div>
        <div className="mt-3.5 type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
          {staffStats.resolvedMonth}
        </div>
      </button>
    </div>
  );
}
