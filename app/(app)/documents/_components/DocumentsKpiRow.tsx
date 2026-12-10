"use client";

import { AlertTriangle, CheckCircle2, ClipboardList, FolderOpen } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentsKpiRow({ state }: { state: DocumentsPageState }) {
  const { isStaff, t, staffStats, kpiFilter, toggleKpiFilter } = state;
  if (!isStaff) return null;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 print:hidden"
      data-testid="documents-kpi-row"
    >
      {/* Pending / Open Requests */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("OPEN")}
        data-testid="kpi-doc-pending"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "OPEN" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("doc_kpi_pending")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {staffStats.openRequests}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums">
            <span>
              {t("doc_kpi_sub_pending").replace("{count}", String(staffStats.pending))}
            </span>
            <span>
              {t("doc_kpi_sub_in_progress").replace("{count}", String(staffStats.inProgress))}
            </span>
          </div>
        </div>
      </button>

      {/* Expiring Soon */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("EXPIRING")}
        data-testid="kpi-doc-expiring"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "EXPIRING" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("doc_kpi_expiring")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {staffStats.expiringTotal}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums">
            <span>
              {t("doc_kpi_sub_expired").replace("{count}", String(staffStats.expired))}
            </span>
            <span>
              {t("doc_kpi_sub_within_30d").replace("{count}", String(staffStats.within30d))}
            </span>
          </div>
        </div>
      </button>

      {/* Missing Vault Docs */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("MISSING")}
        data-testid="kpi-doc-missing"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "MISSING" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FolderOpen className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("doc_kpi_missing_vault")}
          </span>
        </div>
        <div className="mt-3.5 type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
          {staffStats.missingVault}
        </div>
      </button>

      {/* Completed (Month) */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("COMPLETED")}
        data-testid="kpi-doc-completed"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          kpiFilter === "COMPLETED" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("doc_kpi_completed_month")}
          </span>
        </div>
        <div className="mt-3.5 type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
          {staffStats.completedMonth}
        </div>
      </button>
    </div>
  );
}
