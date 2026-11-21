"use client";

import {
  Users,
  MessageSquareWarning,
  FileCheck2,
  AlertTriangle,
  CalendarCheck,
} from "lucide-react";
import { getCountryLabel } from "@/constants/countries";
import { AdminDashboardSkeleton } from "./AdminDashboardSkeleton";
import { StatCard } from "./StatCard";
import { useAdminDashboard } from "../_lib/useAdminDashboard";
import { OverstayAlertCard } from "./OverstayAlertCard";
import { NationalityChart } from "./NationalityChart";
import { IqomahExpiringCard } from "./IqomahExpiringCard";
import { RecentPermissionsCard } from "./RecentPermissionsCard";

export function AdminDashboard() {
  const state = useAdminDashboard();
  const { data, lang, t } = state;
  // Loading, or the data API isn't available yet: show the skeleton layout instead of an error.
  if (!data) return <AdminDashboardSkeleton />;
  const nationalityChartData = data.nationalities.map((n) => ({
    ...n,
    label: getCountryLabel(n.nationality, lang),
  }));
  const complaintData = [
    { name: t("pending"), value: data.complaints.pending },
    { name: t("in_progress"), value: data.complaints.in_progress },
    { name: t("resolved"), value: data.complaints.resolved },
  ];
  return (
    <div className="space-y-6" data-testid="admin-dashboard">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("dashboard")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{t("app_full")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={Users}
          label={t("total_students")}
          value={data.total_students}
          tone="primary"
        />
        <StatCard
          icon={MessageSquareWarning}
          label={t("pending_complaints")}
          value={data.complaints.pending}
          tone="warning"
        />
        <StatCard
          icon={FileCheck2}
          label={t("docs_processed")}
          value={data.documents.completed}
          sub={`${data.documents.pending} ${t("pending").toLowerCase()}`}
          tone="success"
        />
        <StatCard
          icon={AlertTriangle}
          label={t("iqomah_expiring")}
          value={data.iqomah_expiring.length}
          tone="info"
        />
        <StatCard
          icon={CalendarCheck}
          label={t("pending_permissions")}
          value={data.permissions_pending || 0}
          tone="warning"
        />
      </div>

      {/* Smart Overstay Alert Table */}
      <OverstayAlertCard state={state} data={data} />

      <NationalityChart
        state={state}
        nationalityChartData={nationalityChartData}
        complaintData={complaintData}
        data={data}
      />

      <IqomahExpiringCard state={state} data={data} />

      <RecentPermissionsCard state={state} data={data} />
    </div>
  );
}
