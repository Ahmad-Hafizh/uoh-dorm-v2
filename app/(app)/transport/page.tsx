"use client";

import { Suspense } from "react";
import { AlertTriangle, Bus, CalendarDays, CheckCircle2, Clock } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { KpiCard } from "@/components/shared/KpiCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SchedulePageSkeleton } from "../schedule/_components/SchedulePageSkeleton";
import { useTransportPage, type TransportTab } from "./_lib/useTransportPage";
import { TransportHeaderToolbar } from "./_components/TransportHeaderToolbar";
import { BusWavesTab } from "./_components/BusWavesTab";
import { StudentComplianceTab } from "./_components/StudentComplianceTab";
import { AcademicTermsTab } from "./_components/AcademicTermsTab";
import { WaveDrilldownSheet } from "./_components/WaveDrilldownSheet";
import { StudentScheduleInspectDialog } from "./_components/StudentScheduleInspectDialog";

function TransportPageInner() {
  const state = useTransportPage();
  const { t, dir, analytics } = state;

  if (state.authLoading || state.loading || !state.isStaff) {
    return <SchedulePageSkeleton />;
  }

  if (state.error && !analytics) {
    return (
      <div className="mx-auto max-w-[1200px]" data-testid="transport-page-error">
        <ErrorState
          title={t("trans_load_error_title")}
          message={state.errorDetail || t("trans_load_error_desc")}
          onRetry={() => void state.reload()}
          retrying={state.refreshing}
        />
      </div>
    );
  }

  const summary = analytics?.summary;
  const peak = summary?.peakReturnWave;

  const peakTone =
    peak?.status === "OVER_CAPACITY"
      ? "destructive"
      : peak?.status === "NEAR_FULL"
        ? "warning"
        : "success";
  const peakLabel =
    peak?.status === "OVER_CAPACITY"
      ? t("trans_status_over_capacity")
      : peak?.status === "NEAR_FULL"
        ? t("trans_status_near_full")
        : t("trans_status_ok");

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="transport-page">
      <TransportHeaderToolbar state={state} />

      {/* 4 Uniform KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label={t("trans_kpi_compliance")}
          value={`${summary?.compliancePercent ?? 0}%`}
          subValue={`${summary?.submittedCount ?? 0}/${summary?.totalActiveStudents ?? 0}`}
          meta={`${summary?.missingScheduleCount ?? 0} ${t("trans_filter_missing")}`}
          icon={CheckCircle2}
          iconContainerClassName="bg-emerald-50 text-emerald-600"
          onClick={() => {
            state.setComplianceFilter("missing");
            state.setTab("compliance");
          }}
        />

        <KpiCard
          label={t("trans_kpi_active_riders")}
          value={summary?.activeBusRidersCount ?? 0}
          subValue={t("trans_riders_unit")}
          meta={
            state.mode === "DATE"
              ? `${summary?.selfTransportCount ?? 0} ${t("sched_transport_off")} · ${summary?.excludedApprovedLeaveCount ?? 0} ${t("trans_status_on_leave")}`
              : `${summary?.selfTransportCount ?? 0} ${t("sched_transport_off")}`
          }
          icon={Bus}
          iconContainerClassName="bg-blue-50 text-primary"
        />

        <KpiCard
          label={t("trans_kpi_peak_wave")}
          value={
            <span dir="ltr" className="inline-block">
              {peak ? peak.label : "—"}
            </span>
          }
          subValue={peak ? `${peak.riderCount} ${t("trans_riders_unit")}` : undefined}
          meta={
            peak ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span>
                  {peak.busesNeeded} {t("trans_buses_unit")}
                </span>
                <StatusBadge tone={peakTone} label={peakLabel} className="text-[10px] py-0 px-1.5" />
              </div>
            ) : (
              t("trans_no_peak_wave")
            )
          }
          icon={Clock}
          iconContainerClassName="bg-sky-50 text-sky-600"
        />

        <KpiCard
          label={t("trans_kpi_long_gaps")}
          value={summary?.longGapRidersCount ?? 0}
          subValue={t("trans_riders_unit")}
          meta={t("trans_long_gap_threshold_hint")}
          icon={AlertTriangle}
          iconContainerClassName="bg-amber-50 text-amber-600"
          onClick={() => {
            state.setComplianceFilter("long_gap");
            state.setTab("compliance");
          }}
        />
      </div>

      {/* 3 Main Tabs */}
      <Tabs
        dir={dir}
        value={state.tab}
        onValueChange={(v) => state.setTab(v as TransportTab)}
        className="space-y-4"
      >
        <TabsList variant="pill">
          <TabsTrigger value="waves" data-testid="transport-tab-waves">
            {t("trans_tab_waves")}
          </TabsTrigger>
          <TabsTrigger value="compliance" data-testid="transport-tab-compliance">
            {t("trans_tab_compliance")}
          </TabsTrigger>
          {state.isAdmin && (
            <TabsTrigger value="terms" data-testid="transport-tab-terms">
              {t("trans_tab_terms")}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="waves" className="mt-0">
          {!analytics?.term ? (
            <EmptyState
              icon={CalendarDays}
              title={t("sched_no_active_term_title")}
              description={t("trans_no_term_admin_hint")}
            />
          ) : (
            <BusWavesTab
              analytics={analytics}
              onSelectDay={state.handleSelectMatrixDay}
              onSelectBucket={(direction, bucket) => state.setDrilldown({ direction, bucket })}
              onInspectStudent={(sid) => state.setInspectStudentId(sid)}
            />
          )}
        </TabsContent>

        <TabsContent value="compliance" className="mt-0">
          {!analytics?.term ? (
            <EmptyState
              icon={CalendarDays}
              title={t("sched_no_active_term_title")}
              description={t("trans_no_term_admin_hint")}
            />
          ) : (
            <StudentComplianceTab
              directory={analytics.complianceDirectory}
              filter={state.complianceFilter}
              onFilterChange={state.setComplianceFilter}
              search={state.complianceSearch}
              onSearchChange={state.setComplianceSearch}
              onInspectStudent={(sid) => state.setInspectStudentId(sid)}
            />
          )}
        </TabsContent>

        {state.isAdmin && (
          <TabsContent value="terms" className="mt-0">
            <AcademicTermsTab
              terms={state.terms}
              onRefresh={async () => {
                await state.reload();
              }}
            />
          </TabsContent>
        )}
      </Tabs>

      {/* Drill-down Sheet & Student Schedule Modal */}
      <WaveDrilldownSheet
        drilldown={state.drilldown}
        onClose={() => state.setDrilldown(null)}
        onInspectStudent={(sid) => state.setInspectStudentId(sid)}
      />

      <StudentScheduleInspectDialog
        studentId={state.inspectStudentId}
        termId={analytics?.term?.id ?? null}
        onClose={() => state.setInspectStudentId(null)}
      />
    </div>
  );
}

export default function TransportPage() {
  return (
    <Suspense fallback={<SchedulePageSkeleton />}>
      <TransportPageInner />
    </Suspense>
  );
}
