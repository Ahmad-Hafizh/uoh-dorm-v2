"use client";

import { Building2, Clock, UserCheck, Users } from "lucide-react";
import { KpiCard } from "@/components/shared/KpiCard";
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
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      data-testid="dashboard-kpi-row"
    >
      {/* Hero KPI — Total Students */}
      <KpiCard
        variant="gradient"
        gradientTone="normal"
        className="col-span-2 lg:col-span-1"
        href="/students"
        data-testid="kpi-total-students"
        label={t("total_students")}
        icon={Users}
        value={stats.total}
      />

      {/* Active Students */}
      <KpiCard
        href="/students"
        data-testid="kpi-active-students"
        label={t("dash_active_students")}
        icon={UserCheck}
        iconContainerClassName="bg-slate-900 text-white"
        value={stats.active}
      />

      {/* On-leave / Paused Students */}
      <KpiCard
        href="/students"
        data-testid="kpi-on-leave-students"
        label={t("dash_on_leave_students")}
        icon={Clock}
        iconContainerClassName="bg-sky-500 text-white"
        value={stats.on_leave}
      />

      {/* Inside Dorm */}
      <KpiCard
        href="/students"
        data-testid="kpi-inside-dorm"
        label={t("dash_inside_dorm")}
        icon={Building2}
        iconContainerClassName="bg-primary text-white"
        value={stats.inside_sakan}
        subValue={
          stats.outside_sakan > 0
            ? t("dash_outside_dorm_sub").replace("{count}", String(stats.outside_sakan))
            : undefined
        }
      />
    </div>
  );
}
