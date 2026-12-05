"use client";

import { CalendarCheck, FileText, IdCard, MessageSquareWarning } from "lucide-react";
import { KpiCard } from "@/components/shared/KpiCard";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function IqomahStatusCard({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  const daysLeft = data.iqomah_days_left;
  const isCritical = daysLeft != null && daysLeft <= 15;
  const isWarning = daysLeft != null && daysLeft > 15 && daysLeft <= 60;

  const activePermCount = data.active_permissions?.length ?? 0;
  const docsOpen = data.documents_open ?? 0;
  const docsTotal = data.documents_total ?? 0;
  const completedDocsCount = data.documents_completed ?? Math.max(0, docsTotal - docsOpen);
  const permsTotal = data.permissions_total ?? 0;
  const complaintsOpen = data.complaints_open ?? 0;
  const complaintsTotal = data.complaints_total ?? 0;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      data-testid="student-kpi-row"
    >
      {/* Card 1: Primary Highlight — Iqomah / Visa Validity */}
      <KpiCard
        variant="gradient"
        gradientTone={isCritical ? "critical" : isWarning ? "warning" : "normal"}
        className="col-span-2 lg:col-span-1"
        href="/documents"
        data-testid="student-kpi-iqomah"
        label={t("my_iqomah")}
        icon={IdCard}
        value={daysLeft == null ? "—" : daysLeft < 0 ? 0 : daysLeft}
        subValue={daysLeft != null && daysLeft < 0 ? t("iqomah_expired") : t("days_left")}
        meta={
          data.profile?.iqomah_expiry ? (
            <span dir="ltr" className="inline-block tabular-nums">
              {data.profile.iqomah_expiry}
            </span>
          ) : undefined
        }
      />

      {/* Card 2: Documents */}
      <KpiCard
        href="/documents"
        data-testid="student-kpi-documents"
        label={t("documents")}
        icon={FileText}
        iconContainerClassName="bg-primary text-white"
        value={docsOpen}
        subValue={t("completed_count_sub").replace("{count}", String(completedDocsCount))}
      />

      {/* Card 3: Permissions */}
      <KpiCard
        href="/permissions"
        data-testid="student-kpi-permissions"
        label={t("permissions")}
        icon={CalendarCheck}
        iconContainerClassName="bg-sky-500 text-white"
        value={activePermCount}
        subValue={t("total_count_sub").replace("{count}", String(permsTotal))}
      />

      {/* Card 4: Complaints */}
      <KpiCard
        href="/complaints"
        data-testid="student-kpi-complaints"
        label={t("complaints")}
        icon={MessageSquareWarning}
        iconContainerClassName="bg-slate-900 text-white"
        value={complaintsOpen}
        subValue={`/ ${complaintsTotal}`}
      />
    </div>
  );
}
