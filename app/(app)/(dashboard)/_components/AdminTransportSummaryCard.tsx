"use client";

import Link from "next/link";
import { ArrowRight, Bus, CalendarDays, CheckCircle2, Clock } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { AdminScheduleSummary } from "../_lib/adminDashboard";

interface AdminTransportSummaryCardProps {
  summary: AdminScheduleSummary;
}

export function AdminTransportSummaryCard({ summary }: AdminTransportSummaryCardProps) {
  const { t, lang } = useI18n();

  if (!summary.activeTerm) {
    return (
      <div
        className="flex flex-col gap-3 rounded-[20px] border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 shadow-card"
        data-testid="admin-transport-summary-card"
      >
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="text-start">
            <p className="text-sm font-bold text-slate-900">{t("transport_and_schedules")}</p>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_no_term_admin_hint")}</p>
          </div>
        </div>
        <Button asChild variant="pillSecondary" size="sm" className="shrink-0 gap-1.5">
          <Link href="/transport?tab=terms">
            <span>{t("trans_tab_terms")}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
          </Link>
        </Button>
      </div>
    );
  }

  const termLabel =
    lang === "ar" ? summary.activeTerm.nameAr : summary.activeTerm.nameEn;
  const peak = summary.todayPeakReturnWave;
  const todayOverrides = summary.todayCampusOverrides ?? [];
  const wholeCampusOverride = todayOverrides.find((ov) => ov.building === null) ?? null;
  const activeTodayOverride = wholeCampusOverride ?? todayOverrides[0] ?? null;
  const peakTone =
    peak?.status === "OVER_CAPACITY"
      ? "destructive"
      : peak?.status === "NEAR_FULL"
        ? "warning"
        : "success";
  const peakStatusLabel =
    peak?.status === "OVER_CAPACITY"
      ? t("trans_status_over_capacity")
      : peak?.status === "NEAR_FULL"
        ? t("trans_status_near_full")
        : t("trans_status_ok");

  return (
    <div
      className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card"
      data-testid="admin-transport-summary-card"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0 text-start">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">{t("transport_and_schedules")}</h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {termLabel}
              </span>
              {activeTodayOverride && (
                <StatusBadge
                  tone={activeTodayOverride.type === "SUSPENDED" ? "destructive" : "warning"}
                  label={t("trans_admin_card_override_badge")}
                  dot
                  className="text-[10px]"
                  data-testid="admin-card-campus-override-badge"
                />
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t("trans_kpi_compliance")}:</span>
                <strong className="text-slate-900">
                  {summary.submittedCount}/{summary.totalStudents} ({summary.compliancePercent}%)
                </strong>
              </span>

              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Bus className="h-3.5 w-3.5 text-primary" />
                <span>{t("trans_today_bus_riders")}:</span>
                <strong className="text-slate-900">{summary.todayActiveBusRiders}</strong>
              </span>

              {peak && (
                <span className="inline-flex flex-wrap items-center gap-1.5 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-sky-600" />
                  <span>{t("trans_kpi_peak_wave")}:</span>
                  <strong dir="ltr" className="text-slate-900">
                    {peak.label}
                  </strong>
                  <span>
                    ({peak.riderCount} {t("trans_riders_unit")} · {peak.busesNeeded}{" "}
                    {t("trans_buses_unit")})
                  </span>
                  <StatusBadge
                    tone={peakTone}
                    label={peakStatusLabel}
                    className="text-[10px] py-0 px-1.5"
                  />
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {summary.missingCount > 0 && (
            <Button
              asChild
              variant="pillSecondary"
              size="sm"
              className="border-amber-200 text-amber-800 hover:bg-amber-50 gap-1.5"
              data-testid="admin-dash-missing-schedules-btn"
            >
              <Link href="/transport?tab=compliance&filter=missing">
                <span>
                  {summary.missingCount} {t("trans_filter_missing")}
                </span>
              </Link>
            </Button>
          )}
          <Button
            asChild
            variant="pillPrimary"
            size="sm"
            className="gap-1.5"
            data-testid="admin-dash-open-transport-btn"
          >
            <Link href="/transport?tab=waves">
              <span>{t("trans_open_hub")}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
