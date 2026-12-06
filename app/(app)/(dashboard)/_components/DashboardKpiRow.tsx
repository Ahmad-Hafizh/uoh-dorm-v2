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
  const { t, lang } = state;
  const stats = data.student_stats ?? {
    total: data.total_students,
    active: data.total_students,
    on_leave: 0,
    inside_sakan: data.total_students,
    outside_sakan: 0,
  };

  const overstayCount = data.overstay_permissions?.length ?? 0;
  const pausedCount = Math.max(0, stats.total - stats.active);
  const occupancyPct = stats.total > 0 ? Math.round((stats.inside_sakan / stats.total) * 100) : 0;

  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      data-testid="dashboard-kpi-row"
    >
      {/* Hero KPI — Total Students (v1 calm sky-blue gradient + inline icon) */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] bg-gradient-to-br from-[#1F74FF] via-[#4A94FF] to-[#76B2FF] p-5 text-white shadow-[0_8px_24px_rgba(31,116,255,0.22)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F74FF]/50"
        data-testid="kpi-total-students"
      >
        <div className="flex items-center gap-2">
          <Users className="h-[18px] w-[18px] shrink-0 text-white/95" />
          <span className="text-base font-semibold text-white">{t("total_students")}</span>
        </div>
        <div className="mt-3 text-[32px] font-bold leading-none tracking-tight tabular-nums">
          {stats.total}
        </div>
        <p className="mt-2.5 text-xs text-white/85 tabular-nums">
          {lang === "ar"
            ? `${stats.active} منتظم · ${pausedCount} مؤجل`
            : `${stats.active} active · ${pausedCount} paused`}
        </p>
      </Link>

      {/* Active Students */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-active-students"
      >
        <div className="flex items-center gap-2">
          <UserCheck className="h-[18px] w-[18px] shrink-0 text-slate-600" />
          <span className="text-base font-semibold text-slate-600">
            {t("dash_active_students")}
          </span>
        </div>
        <div className="mt-3 text-[32px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.active}
        </div>
        <p className="mt-2.5 text-xs text-slate-500 tabular-nums">
          {lang === "ar"
            ? `${stats.inside_sakan} داخل السكن · ${stats.on_leave} مجاز`
            : `${stats.inside_sakan} inside · ${stats.on_leave} on leave`}
        </p>
      </Link>

      {/* On-leave Students */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-on-leave-students"
      >
        <div className="flex items-center gap-2">
          <Clock className="h-[18px] w-[18px] shrink-0 text-slate-600" />
          <span className="text-base font-semibold text-slate-600">
            {t("dash_on_leave_students")}
          </span>
        </div>
        <div className="mt-3 text-[32px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.on_leave}
        </div>
        <p
          className={`mt-2.5 text-xs tabular-nums ${
            overstayCount > 0 ? "font-semibold text-red-600" : "text-slate-500"
          }`}
        >
          {overstayCount > 0
            ? lang === "ar"
              ? `${overstayCount} تأخر في العودة (GPS)`
              : `${overstayCount} overdue GPS return`
            : lang === "ar"
              ? "لا يوجد تأخر في العودة"
              : "0 overdue GPS returns"}
        </p>
      </Link>

      {/* Inside Dorm */}
      <Link
        href="/students"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="kpi-inside-dorm"
      >
        <div className="flex items-center gap-2">
          <Building2 className="h-[18px] w-[18px] shrink-0 text-slate-600" />
          <span className="text-base font-semibold text-slate-600">{t("dash_inside_dorm")}</span>
        </div>
        <div className="mt-3 text-[32px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
          {stats.inside_sakan}
        </div>
        <p className="mt-2.5 text-xs text-slate-500 tabular-nums">
          {lang === "ar"
            ? `${occupancyPct}% من الطلاب المسجلين`
            : `${occupancyPct}% of registered residents`}
        </p>
      </Link>
    </div>
  );
}
