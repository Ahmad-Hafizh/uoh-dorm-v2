"use client";

import Link from "next/link";
import { Building2, Clock, UserCheck, Users } from "lucide-react";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

export function DashboardKpiRow({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  const stats = data.student_stats ?? {
    total: data.total_students,
    active: data.total_students,
    on_leave: 0,
    inside_sakan: data.total_students,
    outside_sakan: 0,
  };

  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      data-testid="dashboard-kpi-row"
    >
      {/* Hero KPI — Total Students */}
      <Link
        href="/students"
        className="group relative flex flex-col justify-between rounded-[20px] bg-gradient-to-br from-[#1F74FF] via-[#4A94FF] to-[#76B2FF] p-5 text-white shadow-[0_8px_24px_rgba(31,116,255,0.22)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F74FF]/50"
        data-testid="kpi-total-students"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-white/90">{t("total_students")}</span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#2563EB] shadow-xs">
            <Users className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 text-[34px] font-bold leading-none tracking-tight tabular-nums">
          {stats.total}
        </div>
      </Link>

      {/* Active Students */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-active-students"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">
            {t("dash_active_students")}
          </span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111827] text-white">
            <UserCheck className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.active}
        </div>
      </Link>

      {/* On-leave / Paused Students */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-on-leave-students"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">
            {t("dash_on_leave_students")}
          </span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#4F86F7] text-white">
            <Clock className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.on_leave}
        </div>
      </Link>

      {/* Inside Dorm */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-inside-dorm"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">{t("dash_inside_dorm")}</span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white">
            <Building2 className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {stats.inside_sakan}
          </span>
          {stats.outside_sakan > 0 && (
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              {t("dash_outside_dorm_sub").replace("{count}", String(stats.outside_sakan))}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
