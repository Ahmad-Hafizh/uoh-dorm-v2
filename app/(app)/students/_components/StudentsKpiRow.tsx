"use client";

import { AlertTriangle, GraduationCap, UserCheck, Users } from "lucide-react";
import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentsKpiRow({ state }: { state: StudentsPageState }) {
  const { t, tab, kpiStats, toggleKpiFilter, isAdmin, setProgramsModalOpen } = state;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 print:hidden"
      data-testid="students-kpi-row"
    >
      {/* 1. Total Students */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("all")}
        data-testid="kpi-students-total"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          tab === "all" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Users className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("students_kpi_total")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {kpiStats.total}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums min-w-0">
            <span className="truncate">
              {t("students_kpi_sub_inside").replace("{count}", String(kpiStats.insideDorm))}
            </span>
            <span className="truncate">
              {t("students_kpi_sub_outside").replace("{count}", String(kpiStats.outsideDorm))}
            </span>
          </div>
        </div>
      </button>

      {/* 2. Academic Status */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("active")}
        data-testid="kpi-students-academic"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          tab === "active" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <UserCheck className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("students_kpi_academic")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {kpiStats.active}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums min-w-0">
            <span className="truncate">
              {t("students_kpi_sub_active").replace("{count}", String(kpiStats.active))}
            </span>
            <span className="truncate">
              {t("students_kpi_sub_on_leave").replace("{count}", String(kpiStats.onLeave))}
            </span>
          </div>
        </div>
      </button>

      {/* 3. Expiring IDs */}
      <button
        type="button"
        onClick={() => toggleKpiFilter("expiring_soon")}
        data-testid="kpi-students-expiring"
        className={`group flex flex-col justify-between rounded-card border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none ${
          tab === "expiring_soon" ? "border-slate-300" : "border-border"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
          <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
            {t("students_kpi_expiring")}
          </span>
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
            {kpiStats.expiringTotal}
          </span>
          <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums min-w-0">
            <span className="truncate">
              {t("students_kpi_sub_expired").replace("{count}", String(kpiStats.expired))}
            </span>
            <span className="truncate">
              {t("students_kpi_sub_expiring").replace("{count}", String(kpiStats.expiringWithin60d))}
            </span>
          </div>
        </div>
      </button>

      {/* 4. Study Programs */}
      {isAdmin ? (
        <button
          type="button"
          onClick={() => setProgramsModalOpen(true)}
          data-testid="kpi-students-programs"
          className="group flex flex-col justify-between rounded-card border border-border bg-white p-4 sm:p-5 text-start shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
            <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
              {t("students_kpi_programs")}
            </span>
          </div>
          <div className="mt-3.5 flex items-center gap-3">
            <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
              {kpiStats.programsCount}
            </span>
            <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums min-w-0">
              <span className="truncate">
                {t("students_kpi_sub_nationalities").replace(
                  "{count}",
                  String(kpiStats.nationalitiesCount),
                )}
              </span>
            </div>
          </div>
        </button>
      ) : (
        <div
          data-testid="kpi-students-programs"
          className="flex flex-col justify-between rounded-card border border-border bg-white p-4 sm:p-5 text-start shadow-card"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="h-[1.125em] w-[1.125em] shrink-0 text-slate-600" />
            <span className="truncate text-sm sm:text-base font-semibold text-slate-600">
              {t("students_kpi_programs")}
            </span>
          </div>
          <div className="mt-3.5 flex items-center gap-3">
            <span className="type-kpi font-bold tracking-tight text-slate-900 tabular-nums">
              {kpiStats.programsCount}
            </span>
            <div className="flex flex-col type-meta leading-snug text-slate-500 tabular-nums min-w-0">
              <span className="truncate">
                {t("students_kpi_sub_nationalities").replace(
                  "{count}",
                  String(kpiStats.nationalitiesCount),
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
