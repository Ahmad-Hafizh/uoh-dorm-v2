"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CloudLightning,
  FilePlus2,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useStudentDashboard } from "../_lib/useStudentDashboard";
import { StudentDashboardSkeleton } from "./StudentDashboardSkeleton";
import { IqomahStatusCard } from "./IqomahStatusCard";
import { StudentHubCard } from "./StudentHubCard";
import { TodayClassWidget } from "./TodayClassWidget";
import { StudentBusBoardCard } from "./StudentBusBoardCard";
import { TravelCensusBanner } from "@/app/(app)/documents/_components/TravelCensusBanner";

export function StudentDashboard() {
  const state = useStudentDashboard();
  const { data, t, lang, user, refreshing, reload } = state;

  if (state.error && !data) {
    return (
      <div className="mx-auto max-w-[1200px]" data-testid="student-dashboard-error">
        <ErrorState
          title={t("dash_load_error_title")}
          message={state.errorDetail || t("dash_load_error_desc")}
          onRetry={() => void reload()}
          retrying={refreshing}
        />
      </div>
    );
  }

  if (!data) return <StudentDashboardSkeleton />;

  const { profile } = data;
  const iqomahCritical = data.iqomah_days_left != null && data.iqomah_days_left <= 60;
  const passportCritical = data.passport_days_left != null && data.passport_days_left <= 90;
  const missingPassport = Boolean(profile && !profile.passport_file_id);
  const missingIqomah = Boolean(profile && !profile.iqomah_file_id);
  const docsIncomplete = missingPassport || missingIqomah;
  const transportMode = data.transport_mode ?? "REGULAR";
  const isRegularMode = transportMode === "REGULAR";
  const scheduleMissing = Boolean(
    isRegularMode && data.schedule_summary?.active_term && !data.schedule_summary.has_schedule,
  );
  const todayCampusOverrides = data.schedule_summary?.today_campus_overrides ?? [];
  const hasAnyAlert =
    todayCampusOverrides.length > 0 ||
    docsIncomplete ||
    iqomahCritical ||
    passportCritical ||
    scheduleMissing;

  const firstName = (user || null)?.name?.split(" ")[0];
  const greeting = firstName ? `${t("hello")}, ${firstName}` : t("hello");

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="student-dashboard">
      {/* 1. Header Row + Quick Actions */}
      <PageHeader
        title={greeting}
        subtitle={t("tagline")}
        actions={
          <>
            <Button
              asChild
              variant="pillPrimary"
              className="gap-1.5"
              data-testid="quick-new-document-btn"
            >
              <Link href="/documents">
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>{t("new_document_request")}</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="pillSecondary"
              className="gap-1.5"
              data-testid="quick-new-permission-btn"
            >
              <Link href="/permissions">
                <Plus className="h-3.5 w-3.5 text-slate-500" />
                <span>{t("new_permission")}</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="pillSecondary"
              className="gap-1.5"
              data-testid="quick-schedule-btn"
            >
              <Link href="/schedule">
                <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
                <span>{t("class_schedule")}</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="pillSecondary"
              size="icon"
              shape="pill"
              onClick={() => void reload()}
              title={t("dash_refresh")}
              aria-label={t("dash_refresh")}
              data-testid="student-dashboard-refresh-btn"
              className="text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* 2. Slim Contextual Alert Banner(s) & Seasonal Travel Census */}
      <TravelCensusBanner />
      {hasAnyAlert && (
        <div className="space-y-2.5">
          {todayCampusOverrides.map((ov) => {
            const title = lang === "ar" ? ov.title_ar || ov.title_en : ov.title_en || ov.title_ar;
            const scopeLabel = ov.building ?? t("sched_ov_banner_all_campus");
            const typeLabel =
              ov.type === "SUSPENDED"
                ? t("sched_ov_type_suspended")
                : t("sched_ov_type_online_only");
            const busNote =
              ov.type === "SUSPENDED"
                ? t("sched_ov_student_bus_note_suspended")
                : t("sched_ov_student_bus_note_online");
            return (
              <Alert
                key={ov.id}
                variant={ov.type === "SUSPENDED" ? "destructive" : "warning"}
                size="slim"
                data-testid="student-dashboard-campus-override-alert"
              >
                <CloudLightning className="h-4 w-4" />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5 text-start">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                      <span>{t("sched_ov_student_banner_title")}</span>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold">
                        {scopeLabel}
                      </span>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold">
                        {typeLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold">{title}</p>
                    <p className="text-[11px] opacity-90">{ov.notes || busNote}</p>
                  </div>
                  <Link
                    href="/schedule"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold hover:underline"
                  >
                    <span>{t("sched_open_schedule")}</span>
                    <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                  </Link>
                </div>
              </Alert>
            );
          })}

          {docsIncomplete && (
            <Alert variant="destructive" size="slim" data-testid="docs-missing-alert">
              <AlertTriangle className="h-4 w-4" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-rose-900">
                    {t("docs_missing_alert")}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {missingPassport && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 type-badge font-medium text-rose-800">
                        • {t("passport")}
                      </span>
                    )}
                    {missingIqomah && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 type-badge font-medium text-rose-800">
                        • {t("doc_residency_scan_label")}
                      </span>
                    )}
                  </div>
                </div>

                <Button
                  asChild
                  size="sm"
                  variant="pillSecondary"
                  className="shrink-0 border-rose-300 text-rose-800 hover:bg-rose-100 gap-1.5"
                  data-testid="upload-docs-cta"
                >
                  <Link href="/documents">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t("documents")}</span>
                  </Link>
                </Button>
              </div>
            </Alert>
          )}

          {iqomahCritical && (
            <Alert variant="warning" size="slim">
              <AlertTriangle className="h-4 w-4" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-xs text-amber-900">
                  <span className="font-semibold">{t("warning_expiring")}</span>{" "}
                  <span className="text-amber-800 tabular-nums">
                    (
                    {profile?.iqomah_expiry && (
                      <>
                        <span dir="ltr" className="inline-block tabular-nums">
                          {profile.iqomah_expiry}
                        </span>{" "}
                        ·{" "}
                      </>
                    )}
                    {data.iqomah_days_left} {t("days_left")})
                  </span>
                </div>
                <Link
                  href="/documents"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-900 hover:underline"
                >
                  <span>{t("documents")}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                </Link>
              </div>
            </Alert>
          )}

          {passportCritical && (
            <Alert variant="warning" size="slim">
              <AlertTriangle className="h-4 w-4" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-xs text-amber-900">
                  <span className="font-semibold">{t("passport_expiring_warning")}</span>{" "}
                  <span className="text-amber-800 tabular-nums">
                    (
                    {profile?.passport_expiry && (
                      <>
                        <span dir="ltr" className="inline-block tabular-nums">
                          {profile.passport_expiry}
                        </span>{" "}
                        ·{" "}
                      </>
                    )}
                    {data.passport_days_left} {t("days_left")})
                  </span>
                </div>
                <Link
                  href="/documents"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-900 hover:underline"
                >
                  <span>{t("documents")}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                </Link>
              </div>
            </Alert>
          )}
          {scheduleMissing && (
            <Alert variant="warning" size="slim" data-testid="schedule-missing-alert">
              <CalendarDays className="h-4 w-4" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 text-xs text-amber-900">
                  <span className="font-semibold">{t("sched_missing_alert_title")}</span>{" "}
                  <span className="text-amber-800">{t("sched_missing_alert_desc")}</span>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="pillSecondary"
                  className="shrink-0 border-amber-300 text-amber-900 hover:bg-amber-100 gap-1.5"
                  data-testid="upload-schedule-cta"
                >
                  <Link href="/schedule">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t("sched_import_or_add_cta")}</span>
                  </Link>
                </Button>
              </div>
            </Alert>
          )}
        </div>
      )}

      {/* 3. Row 1 — 4 Uniform KPI Cards */}
      <IqomahStatusCard state={state} data={data} />

      {/* 3b. Today's / Next Class Widget (Asia/Riyadh) — REGULAR mode only */}
      {isRegularMode && data.schedule_summary?.has_schedule && (
        <TodayClassWidget scheduleSummary={data.schedule_summary} />
      )}

      {/* 3c. Live Dormitory Bus Schedule Board + 1-Tap Check-in (renders only when Admin enabled) */}
      <StudentBusBoardCard />

      {/* 4. Row 2 — Unified Full-Width Student Hub Card */}
      <StudentHubCard state={state} data={data} />
    </div>
  );
}
