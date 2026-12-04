"use client";

import { AlertTriangle, FilePlus2, Plus, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useStudentDashboard } from "../_lib/useStudentDashboard";
import { StudentDashboardSkeleton } from "./StudentDashboardSkeleton";
import { IqomahStatusCard } from "./IqomahStatusCard";
import { StudentHubCard } from "./StudentHubCard";

export function StudentDashboard() {
  const state = useStudentDashboard();
  const { data, t, user, lang, refreshing, reload } = state;

  if (state.error && !data) {
    return (
      <div
        className="mx-auto max-w-[1200px] flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-10 text-center"
        data-testid="student-dashboard-error"
      >
        <AlertTriangle className="mb-3 h-8 w-8 text-rose-500" />
        <h2 className="text-base font-semibold text-slate-900">
          {lang === "ar"
            ? "تعذر تحميل بيانات لوحة التحكم"
            : "Failed to load dashboard data"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {state.errorDetail ||
            (lang === "ar"
              ? "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى."
              : "Something went wrong while connecting to the server. Please try again.")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void reload()}
          disabled={refreshing}
          data-testid="student-dashboard-retry-btn"
          className="mt-4 gap-2 bg-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>{lang === "ar" ? "إعادة المحاولة" : "Retry"}</span>
        </Button>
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

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="student-dashboard">
      {/* 1. Header Row + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
            {t("hello")}, {(user || null)?.name?.split(" ")[0]}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{t("tagline")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/documents"
            data-testid="quick-new-document-btn"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-[0_2px_8px_rgba(37,99,235,0.22)] transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>{t("new_document_request")}</span>
          </Link>

          <Link
            href="/permissions"
            data-testid="quick-new-permission-btn"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <Plus className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("new_permission")}</span>
          </Link>

          <button
            type="button"
            onClick={() => void reload()}
            title={t("dash_refresh")}
            aria-label={t("dash_refresh")}
            data-testid="student-dashboard-refresh-btn"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2. Slim Contextual Alert Banner(s) */}
      {hasAnyAlert && (
        <div className="space-y-2.5">
          {docsIncomplete && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3"
              data-testid="docs-missing-alert"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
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
              </div>
              <Link href="/documents" className="shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-full border-rose-300 bg-white px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 gap-1.5"
                  data-testid="upload-docs-cta"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t("documents")}</span>
                </Button>
              </Link>
            </div>
          )}

          {iqomahCritical && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <div className="text-xs text-amber-900">
                  <span className="font-semibold">{t("warning_expiring")}</span>{" "}
                  <span className="text-amber-800 tabular-nums">
                    ({profile?.iqomah_expiry} · {data.iqomah_days_left} {t("days_left")})
                  </span>
                </div>
              </div>
              <Link href="/documents" className="shrink-0 text-xs font-semibold text-amber-900 hover:underline">
                {t("documents")} →
              </Link>
            </div>
          )}

          {passportCritical && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <div className="text-xs text-amber-900">
                  <span className="font-semibold">{t("passport_expiring_warning")}</span>{" "}
                  <span className="text-amber-800 tabular-nums">
                    ({profile?.passport_expiry} · {data.passport_days_left} {t("days_left")})
                  </span>
                </div>
              </div>
              <Link href="/documents" className="shrink-0 text-xs font-semibold text-amber-900 hover:underline">
                {t("documents")} →
              </Link>
            </div>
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
