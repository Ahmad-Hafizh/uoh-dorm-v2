"use client";

import { AlertTriangle, Upload } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useStudentDashboard } from "../_lib/useStudentDashboard";
import { StudentDashboardSkeleton } from "./StudentDashboardSkeleton";
import { IqomahStatusCard } from "./IqomahStatusCard";
import { DocumentUpdatesBanner } from "./DocumentUpdatesBanner";
import { ActivePermissionsBanner } from "./ActivePermissionsBanner";
import { NewDocumentRequestCard } from "./NewDocumentRequestCard";
import { RecentAnnouncements } from "./RecentAnnouncements";

export function StudentDashboard() {
  const state = useStudentDashboard();
  const { data, t, user } = state;
  // Loading, or the data API isn't available yet: show the skeleton layout instead of an error.
  if (!data) return <StudentDashboardSkeleton />;
  const { profile } = data;
  const expSoon = data.iqomah_days_left != null && data.iqomah_days_left <= 30;
  const missingPassport = profile && !profile.passport_file_id;
  const missingIqomah = profile && !profile.iqomah_file_id;
  const docsIncomplete = missingPassport || missingIqomah;
  return (
    <div className="space-y-6" data-testid="student-dashboard">
      {/* ── 1. Welcome Header ─────────────────────────────────── */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t("hello")}, {(user || null)?.name?.split(" ")[0]}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">{t("tagline")}</p>
      </div>

      {/* ── 2. Alerts (Missing Docs & Expiration Warning) ─────── */}
      {docsIncomplete && (
        <div
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 shadow-sm"
          data-testid="docs-missing-alert"
        >
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-red-900">{t("docs_missing_alert")}</div>
            <div className="text-xs text-red-800 mt-0.5 flex flex-wrap gap-2">
              {missingPassport && (
                <span className="rounded-full bg-white/60 px-2 py-0.5">• {t("passport")}</span>
              )}
              {missingIqomah && (
                <span className="rounded-full bg-white/60 px-2 py-0.5">• {t("iqomah_number")}</span>
              )}
            </div>
          </div>
          <Link href="/profile">
            <Button
              size="sm"
              variant="outline"
              className="border-red-300 hover:bg-red-100 gap-1.5 h-8 text-xs font-medium"
              data-testid="upload-docs-cta"
            >
              <Upload className="h-3.5 w-3.5" /> {t("my_documents")}
            </Button>
          </Link>
        </div>
      )}

      {expSoon && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-amber-900">{t("warning_expiring")}</div>
            <div className="text-xs text-amber-800 mt-0.5 tabular-nums">
              {t("iqomah_expiry")}: {profile?.iqomah_expiry} · {data.iqomah_days_left}{" "}
              {t("days_left")}
            </div>
          </div>
        </div>
      )}

      {/* ── 3. 4 Main Stat Cards (Immediate Visibility) ──────── */}
      <IqomahStatusCard state={state} data={data} />

      {/* ── 4. Balanced 2-Column Grid (LG screens) ───────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* ── KOLOM 1: Document Updates & Active Permissions ──── */}
        <div className="space-y-6">
          {/* Document Updates from Staff/Admin (Max 2 cards) */}
          <DocumentUpdatesBanner state={state} data={data} />

          {/* Active & Upcoming Permissions */}
          <ActivePermissionsBanner state={state} data={data} />

          {/* Friendly placeholder when Kolom 1 is completely clear */}
          <NewDocumentRequestCard state={state} data={data} />
        </div>

        {/* ── KOLOM 2: Announcements & Profile Summary ────────── */}
        <RecentAnnouncements state={state} profile={profile} data={data} />
      </div>
    </div>
  );
}
