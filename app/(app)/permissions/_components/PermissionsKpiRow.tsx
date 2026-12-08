"use client";

import { AlertTriangle, Bus, CheckCircle2, Clock } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function PermissionsKpiRow({ state }: { state: PermissionsPageState }) {
  const { isStaff, lang, staffStats, filterStatus, setFilterStatus } = state;
  if (!isStaff) return null;

  const toggleStatus = (status: string) => {
    setFilterStatus(filterStatus === status ? "ALL" : status);
  };

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      data-testid="permissions-kpi-row"
    >
      {/* Active Journeys (with 2-line domestic / international breakdown beside count) */}
      <button
        type="button"
        onClick={() => toggleStatus("ACTIVE")}
        data-testid="kpi-active-journeys"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          filterStatus === "ACTIVE" ? "border-slate-300" : "border-[#EAEFF5]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Bus className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {lang === "ar" ? "الرحلات النشطة" : "Active Journeys"}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3.5">
          <span className="text-[2rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {staffStats.active}
          </span>
          <div className="flex flex-col text-xs leading-snug text-slate-400 tabular-nums">
            <span>
              {lang === "ar"
                ? `${staffStats.domesticActive} داخلية`
                : `${staffStats.domesticActive} domestic`}
            </span>
            <span>
              {lang === "ar"
                ? `${staffStats.internationalActive} دولية`
                : `${staffStats.internationalActive} international`}
            </span>
          </div>
        </div>
      </button>

      {/* Pending Review */}
      <button
        type="button"
        onClick={() => toggleStatus("PENDING")}
        data-testid="kpi-pending-review"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          filterStatus === "PENDING" ? "border-slate-300" : "border-[#EAEFF5]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {lang === "ar" ? "قيد المراجعة" : "Pending Review"}
          </span>
        </div>
        <div className="mt-3.5 text-[2rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {staffStats.pending}
        </div>
      </button>

      {/* Overdue Returns */}
      <button
        type="button"
        onClick={() => toggleStatus("OVERDUE")}
        data-testid="kpi-overdue-returns"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          filterStatus === "OVERDUE" ? "border-slate-300" : "border-[#EAEFF5]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {lang === "ar" ? "تأخر العودة" : "Overdue Returns"}
          </span>
        </div>
        <div className="mt-3.5 text-[2rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {staffStats.overdue}
        </div>
      </button>

      {/* Completed (Month) */}
      <button
        type="button"
        onClick={() => toggleStatus("COMPLETED")}
        data-testid="kpi-completed-month"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          filterStatus === "COMPLETED" ? "border-slate-300" : "border-[#EAEFF5]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-base font-semibold text-slate-600">
            {lang === "ar" ? "المكتملة (الشهر)" : "Completed (Month)"}
          </span>
        </div>
        <div className="mt-3.5 text-[2rem] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {staffStats.completedMonth}
        </div>
      </button>
    </div>
  );
}
