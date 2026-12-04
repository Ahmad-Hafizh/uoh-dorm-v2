"use client";

import Link from "next/link";
import { CalendarCheck, FileText, IdCard, MessageSquareWarning } from "lucide-react";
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

  const heroGradient = isCritical
    ? "bg-gradient-to-br from-[#DC2626] via-[#EF4444] to-[#F87171] shadow-[0_8px_24px_rgba(239,68,68,0.24)] focus-visible:ring-[#EF4444]/50"
    : isWarning
      ? "bg-gradient-to-br from-[#D97706] via-[#F59E0B] to-[#FBBF24] shadow-[0_8px_24px_rgba(245,158,11,0.24)] focus-visible:ring-[#F59E0B]/50"
      : "bg-gradient-to-br from-[#1F74FF] via-[#4A94FF] to-[#76B2FF] shadow-[0_8px_24px_rgba(31,116,255,0.22)] focus-visible:ring-[#1F74FF]/50";

  const heroIconTone = isCritical
    ? "text-[#DC2626]"
    : isWarning
      ? "text-[#D97706]"
      : "text-[#2563EB]";

  const activePermCount = data.active_permissions?.length ?? 0;
  const docsOpen = data.documents_open ?? 0;
  const docsTotal = data.documents_total ?? 0;
  const completedDocsCount = data.documents_completed ?? Math.max(0, docsTotal - docsOpen);
  const permsTotal = data.permissions_total ?? 0;
  const complaintsOpen = data.complaints_open ?? 0;
  const complaintsTotal = data.complaints_total ?? 0;

  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      data-testid="student-kpi-row"
    >
      {/* Card 1: Primary Highlight — Iqomah / Visa Validity */}
      <Link
        href="/documents"
        className={`group relative flex flex-col justify-between rounded-[20px] p-5 text-white transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 ${heroGradient}`}
        data-testid="student-kpi-iqomah"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-white/90">{t("my_iqomah")}</span>
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-xs ${heroIconTone}`}
          >
            <IdCard className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums">
            {daysLeft == null ? "—" : daysLeft < 0 ? 0 : daysLeft}
          </span>
          <span className="text-xs font-medium text-white/90">
            {daysLeft != null && daysLeft < 0 ? t("iqomah_expired") : t("days_left")}
          </span>
        </div>
        {data.profile?.iqomah_expiry && (
          <div className="mt-1.5 text-[11px] font-medium text-white/80 tabular-nums">
            {data.profile.iqomah_expiry}
          </div>
        )}
      </Link>

      {/* Card 2: Documents */}
      <Link
        href="/documents"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="student-kpi-documents"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">{t("documents")}</span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white">
            <FileText className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {docsOpen}
          </span>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            {t("completed_count_sub").replace("{count}", String(completedDocsCount))}
          </span>
        </div>
      </Link>

      {/* Card 3: Permissions */}
      <Link
        href="/permissions"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="student-kpi-permissions"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">{t("permissions")}</span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#4F86F7] text-white">
            <CalendarCheck className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {activePermCount}
          </span>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            {t("total_count_sub").replace("{count}", String(permsTotal))}
          </span>
        </div>
      </Link>

      {/* Card 4: Complaints */}
      <Link
        href="/complaints"
        className="group flex flex-col justify-between rounded-[20px] border border-[#EAEFF5] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        data-testid="student-kpi-complaints"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-slate-500">{t("complaints")}</span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111827] text-white">
            <MessageSquareWarning className="h-[18px] w-[18px]" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[34px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {complaintsOpen}
          </span>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            / {complaintsTotal}
          </span>
        </div>
      </Link>
    </div>
  );
}
