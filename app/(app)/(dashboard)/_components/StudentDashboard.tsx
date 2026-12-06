"use client";

import { AlertTriangle, ArrowRight, FilePlus2, Plus, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useStudentDashboard } from "../_lib/useStudentDashboard";
import { StudentDashboardSkeleton } from "./StudentDashboardSkeleton";
import { IqomahStatusCard } from "./IqomahStatusCard";
import { StudentHubCard } from "./StudentHubCard";

export function StudentDashboard() {
  const state = useStudentDashboard();
  const { data, t, user, refreshing, reload } = state;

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
  const hasAnyAlert = docsIncomplete || iqomahCritical || passportCritical;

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

      {/* 2. Slim Contextual Alert Banner(s) */}
      {hasAnyAlert && (
        <div className="space-y-2.5">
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
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                        • {t("passport")}
                      </span>
                    )}
                    {missingIqomah && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                        • {t("iqomah_number")}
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
        </div>
      )}

      {/* 3. Row 1 — 4 Uniform KPI Cards */}
      <IqomahStatusCard state={state} data={data} />

      {/* 4. Row 2 — Unified Full-Width Student Hub Card */}
      <StudentHubCard state={state} data={data} />
    </div>
  );
}
