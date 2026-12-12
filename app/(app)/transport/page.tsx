"use client";

import { Suspense } from "react";
import {
  AlertTriangle,
  Bus,
  CalendarDays,
  CheckCircle2,
  Clock,
  CloudLightning,
  GraduationCap,
  Loader2,
  Palmtree,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { KpiCard } from "@/components/shared/KpiCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { SchedulePageSkeleton } from "../schedule/_components/SchedulePageSkeleton";
import { useTransportPage, type TransportTab } from "./_lib/useTransportPage";
import { TransportHeaderToolbar } from "./_components/TransportHeaderToolbar";
import { BusWavesTab } from "./_components/BusWavesTab";
import { ExamDispatchTab } from "./_components/ExamDispatchTab";
import { ExamMasterTab } from "./_components/ExamMasterTab";
import { StudentComplianceTab } from "./_components/StudentComplianceTab";
import { FleetManagementTab } from "./_components/FleetManagementTab";
import { CampusOverridesTab } from "./_components/CampusOverridesTab";
import { AcademicTermsTab } from "./_components/AcademicTermsTab";
import { WaveDrilldownSheet } from "./_components/WaveDrilldownSheet";
import { StudentScheduleInspectDialog } from "./_components/StudentScheduleInspectDialog";
import { CalendarTransportSuggestionsBanner } from "./_components/CalendarTransportSuggestionsBanner";

function TransportPageInner() {
  const state = useTransportPage();
  const { t, lang, dir, analytics } = state;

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
  const activeOverrides = analytics?.activeCampusOverrides ?? [];
  const hasWholeCampusOverride = activeOverrides.some((ov) => ov.building === null);
  const taarudhToday = analytics?.taarudhExamsToday;
  const isExamMode = state.activeOperationalMode === "EXAM";
  const isBreakMode = state.activeOperationalMode === "BREAK";
  const examDatesList = state.examAnalytics?.examDatesOverview.map((d) => d.date) ?? [];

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

      {/* Operational Mode Switcher Bar (REGULAR vs EXAM vs BREAK) */}
      <div
        className={cn(
          "flex flex-col gap-2.5 rounded-[20px] border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
          isExamMode
            ? "border-amber-200 bg-amber-50/70"
            : isBreakMode
              ? "border-slate-200 bg-slate-50/90"
              : "border-border bg-white shadow-card",
        )}
        data-testid="transport-mode-bar"
      >
        <div className="flex items-center gap-2.5 min-w-0 text-start">
          <div
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-full",
              isExamMode
                ? "bg-amber-100 text-amber-700"
                : isBreakMode
                  ? "bg-slate-200/80 text-slate-700"
                  : "bg-blue-50 text-primary",
            )}
          >
            {isBreakMode ? (
              <Palmtree className="h-4.5 w-4.5" />
            ) : (
              <GraduationCap className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-slate-900">
                {t("trans_mode_switcher_label")}
              </p>
              <StatusBadge
                tone={isExamMode ? "warning" : isBreakMode ? "neutral" : "info"}
                label={
                  isExamMode
                    ? t("trans_mode_exam_label")
                    : isBreakMode
                      ? t("trans_mode_break_label")
                      : t("trans_mode_regular_label")
                }
                dot
                className="text-[10px] py-0 px-2"
              />
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              {isExamMode
                ? t("trans_mode_exam_active_hint")
                : isBreakMode
                  ? t("trans_mode_break_active_hint")
                  : t("trans_mode_regular_active_hint")}
            </p>
          </div>
        </div>

        {state.canManageTransport && (
          <div className="inline-flex flex-wrap items-center rounded-full bg-slate-100 p-1 self-start sm:self-auto shrink-0">
            {(
              [
                { key: "REGULAR", label: t("trans_mode_regular_label") },
                { key: "EXAM", label: t("trans_mode_exam_label") },
                { key: "BREAK", label: t("trans_mode_break_label") },
              ] as const
            ).map((opt) => {
              const active = state.activeOperationalMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={state.switchingMode}
                  onClick={() => void state.handleSwitchTransportMode(opt.key)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs transition-all whitespace-nowrap",
                    active
                      ? opt.key === "EXAM"
                        ? "bg-amber-600 font-semibold text-white shadow-xs"
                        : opt.key === "BREAK"
                          ? "bg-slate-800 font-semibold text-white shadow-xs"
                          : "bg-white font-semibold text-slate-900 shadow-xs"
                      : "font-medium text-slate-600 hover:text-slate-900",
                  )}
                  data-testid={`transport-mode-switch-${opt.key.toLowerCase()}`}
                >
                  {state.switchingMode && active && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Academic Calendar 1-Click Transport Suggestions */}
      <CalendarTransportSuggestionsBanner
        isAdmin={state.canManageTransport}
        activeOperationalMode={state.activeOperationalMode}
        onApplied={() => state.reload()}
      />

      {/* Calm Break / Holiday Mode Banner */}
      {isBreakMode && (
        <Alert
          variant="default"
          size="slim"
          className="border-slate-200 bg-slate-50 text-slate-800 [&>svg]:text-slate-600"
          data-testid="transport-break-mode-banner"
        >
          <Palmtree className="h-4 w-4" />
          <div className="space-y-0.5 text-start">
            <p className="text-xs font-bold text-slate-900">
              {t("trans_mode_break_banner_title")}
            </p>
            <p className="text-xs text-slate-600">
              {t("trans_mode_break_banner_desc")}
            </p>
          </div>
        </Alert>
      )}

      {/* Ta'arudh Week Info Banner during REGULAR mode in DATE view */}
      {!isExamMode && !isBreakMode && state.mode === "DATE" && taarudhToday && taarudhToday.count > 0 && (
        <Alert
          variant="default"
          size="slim"
          className="border-blue-200 bg-blue-50/70 text-blue-950 [&>svg]:text-primary"
          data-testid="taarudh-exams-today-banner"
        >
          <GraduationCap className="h-4 w-4" />
          <div className="space-y-1.5 text-start">
            <p className="text-xs font-bold">
              {t("trans_taarudh_today_banner_title").replace("{count}", String(taarudhToday.count))}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {taarudhToday.students.slice(0, 10).map((entry) => (
                <span
                  key={`${entry.studentId}-${entry.courseCode}-${entry.startTime}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-slate-800"
                >
                  <span>{lang === "ar" ? entry.arabicName || entry.name : entry.name}</span>
                  <span dir="ltr" className="font-mono text-[10px] font-bold text-primary">
                    {entry.courseCode}
                  </span>
                  <span dir="ltr" className="text-[10px] text-slate-500 tabular-nums">
                    {entry.startTime}–{entry.endTime}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </Alert>
      )}

      {/* Prominent Ta'liq Dirosah Banner in DATE mode */}
      {state.mode === "DATE" && activeOverrides.length > 0 && (
        <Alert
          variant={activeOverrides.some((o) => o.type === "SUSPENDED") ? "destructive" : "warning"}
          size="slim"
          data-testid="transport-campus-override-banner"
        >
          <CloudLightning className="h-4 w-4" />
          <div className="space-y-1.5 text-start">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span>{t("trans_ov_banner_title")}</span>
              {analytics?.filters.date && (
                <span dir="ltr" className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-mono tabular-nums">
                  {analytics.filters.date}
                </span>
              )}
            </div>
            <p className="text-xs">
              {hasWholeCampusOverride
                ? t("trans_ov_banner_all_desc")
                : t("trans_ov_banner_building_desc")}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {activeOverrides.map((ov) => (
                <span
                  key={ov.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-900"
                >
                  <span>{ov.building ?? t("sched_ov_banner_all_campus")}</span>
                  <span>·</span>
                  <span>{lang === "ar" ? ov.titleAr : ov.titleEn}</span>
                </span>
              ))}
            </div>
          </div>
        </Alert>
      )}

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
            {isExamMode ? t("trans_tab_exam_dispatch") : t("trans_tab_waves")}
          </TabsTrigger>
          <TabsTrigger value="exams" data-testid="transport-tab-exams">
            {t("trans_tab_exam_master")}
          </TabsTrigger>
          <TabsTrigger value="compliance" data-testid="transport-tab-compliance">
            {t("trans_tab_compliance")}
          </TabsTrigger>
          <TabsTrigger value="fleet" data-testid="transport-tab-fleet">
            {t("trans_tab_fleet")}
          </TabsTrigger>
          <TabsTrigger value="overrides" data-testid="transport-tab-overrides">
            <span>{t("trans_tab_overrides")}</span>
            {state.campusOverrides.length > 0 && (
              <span className="ms-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
                {state.campusOverrides.length}
              </span>
            )}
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
          ) : isExamMode && state.examAnalytics ? (
            <ExamDispatchTab
              examAnalytics={state.examAnalytics}
              isAdmin={state.canManageTransport}
              onSelectDate={state.setExamDate}
              onExportExcel={state.handleExportExamExcel}
              onInspectStudent={(sid) => state.setInspectStudentId(sid)}
              onGoToExamMaster={() => state.setTab("exams")}
              onRefresh={async () => {
                await state.reload();
              }}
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

        <TabsContent value="exams" className="mt-0">
          {!analytics?.term ? (
            <EmptyState
              icon={CalendarDays}
              title={t("sched_no_active_term_title")}
              description={t("trans_no_term_admin_hint")}
            />
          ) : (
            <ExamMasterTab
              termId={analytics.term.id}
              zones={state.masterConfig?.zones ?? []}
              isAdmin={state.canManageTransport}
              onChanged={async () => {
                await state.reload();
              }}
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

        <TabsContent value="fleet" className="mt-0">
          {state.masterConfig && (
            <FleetManagementTab
              masterConfig={state.masterConfig}
              termId={analytics?.term?.id ?? null}
              examDates={examDatesList}
              isAdmin={state.canManageTransport}
              onRefresh={async () => {
                await state.reload();
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="overrides" className="mt-0">
          {!analytics?.term ? (
            <EmptyState
              icon={CalendarDays}
              title={t("sched_no_active_term_title")}
              description={t("trans_no_term_admin_hint")}
            />
          ) : (
            <CampusOverridesTab
              termId={analytics.term.id}
              availableBuildings={analytics.availableBuildings}
              overrides={state.campusOverrides}
              defaultDate={state.date}
              canManage={state.canManageTransport}
              onRefresh={async () => {
                await state.reload();
              }}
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
