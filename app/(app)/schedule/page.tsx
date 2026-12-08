"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Bus,
  CalendarDays,
  CalendarPlus,
  Clock,
  CloudLightning,
  FileText,
  GraduationCap,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "@/lib/api";
import type { StudentExamScheduleResponse } from "@/lib/server/exams";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FileViewButton } from "@/components/shared/FilePreview";
import { KpiCard } from "@/components/shared/KpiCard";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  addDaysToIsoDate,
  formatMinuteTo24h,
  getRiyadhTodayIsoDate,
} from "@/lib/schedule/time";
import { useSchedulePage } from "./_lib/useSchedulePage";
import { DAY_LABEL_KEYS } from "./_lib/utils";
import { SchedulePageSkeleton } from "./_components/SchedulePageSkeleton";
import { WeeklyTimetableGrid } from "./_components/WeeklyTimetableGrid";
import { ImportSchedulePdfDialog } from "./_components/ImportSchedulePdfDialog";
import { ManualClassDialog } from "./_components/ManualClassDialog";
import { CalendarExportDialog } from "./_components/CalendarExportDialog";
import { MyExamsTab } from "./_components/MyExamsTab";

type ScheduleMainTab = "timetable" | "exams";

function SchedulePageInner() {
  const s = useSchedulePage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, lang, dir } = s;
  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);

  const initialTab: ScheduleMainTab =
    searchParams.get("tab") === "exams" ? "exams" : "timetable";
  const [activeTab, setActiveTab] = useState<ScheduleMainTab>(initialTab);
  const [examStats, setExamStats] = useState<StudentExamScheduleResponse["stats"] | null>(null);

  const effectiveTermId = s.selectedTermId ?? s.currentTerm?.id ?? null;

  useEffect(() => {
    if (!s.isStudent || !effectiveTermId) return;
    let active = true;
    (async () => {
      try {
        const { data } = await api.get<StudentExamScheduleResponse>(
          `/exams/me?termId=${encodeURIComponent(effectiveTermId)}`,
        );
        if (active) setExamStats(data.stats);
      } catch {
        // Non-critical badge pre-fetch
      }
    })();
    return () => {
      active = false;
    };
  }, [s.isStudent, effectiveTermId, s.schedule?.entries.length]);

  const handleExamStatsUpdated = useCallback((stats: StudentExamScheduleResponse["stats"]) => {
    setExamStats(stats);
  }, []);

  useEffect(() => {
    if (!s.authLoading && s.user && !s.isStudent) {
      router.replace("/transport");
    }
  }, [router, s.authLoading, s.isStudent, s.user]);

  if (s.authLoading || s.loading) {
    return <SchedulePageSkeleton />;
  }

  // Non-student roles (ADMIN / STAFF) redirect cleanly to /transport (with manual fallback button)
  if (!s.isStudent) {
    return (
      <div className="mx-auto max-w-[1200px] space-y-5" data-testid="schedule-staff-notice">
        <PageHeader title={t("class_schedule")} subtitle={t("sched_page_subtitle")} />
        <EmptyState
          icon={Bus}
          title={t("sched_staff_view_title")}
          description={t("sched_staff_view_desc")}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="pillPrimary">
                <Link href="/transport">{t("transport_and_schedules")}</Link>
              </Button>
              <Button asChild variant="pillSecondary">
                <Link href="/">{t("dashboard")}</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (s.error && !s.currentTerm && !s.schedule) {
    return (
      <div className="mx-auto max-w-[1200px]" data-testid="schedule-page-error">
        <ErrorState
          title={t("sched_load_error_title")}
          message={s.errorDetail || t("sched_load_error_desc")}
          onRetry={() => void s.reload()}
          retrying={s.refreshing}
        />
      </div>
    );
  }

  const entries = s.schedule?.entries ?? [];
  const hasEntries = entries.length > 0;
  const termName = s.currentTerm
    ? lang === "ar"
      ? s.currentTerm.nameAr || s.currentTerm.nameEn
      : s.currentTerm.nameEn || s.currentTerm.nameAr
    : null;
  const todayIso = getRiyadhTodayIsoDate();
  const next7Iso = addDaysToIsoDate(todayIso, 7);
  const upcomingOverrides = s.campusOverrides.filter(
    (ov) => ov.date >= todayIso && ov.date <= next7Iso,
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="schedule-page">
      {/* 1. Page Header & Primary Actions */}
      <PageHeader
        title={t("class_schedule")}
        subtitle={t("sched_page_subtitle")}
        meta={
          s.terms.length > 1 && s.selectedTermId ? (
            <Select dir={dir} value={s.selectedTermId} onValueChange={(v) => void s.handleSelectTerm(v)}>
              <SelectTrigger
                className="h-8 w-auto min-w-[170px] rounded-full bg-white border-slate-200 shadow-control text-xs font-semibold"
                data-testid="schedule-term-selector"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {s.terms.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    <span>{lang === "ar" ? term.nameAr : term.nameEn}</span>
                    {term.isActive && (
                      <span className="ms-1.5 text-[10px] font-semibold text-primary">
                        ({t("active")})
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : termName ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary"
              data-testid="schedule-active-term-badge"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{termName}</span>
            </span>
          ) : null
        }
        actions={
          s.currentTerm && activeTab === "timetable" ? (
            <>
              <Button
                type="button"
                variant="pillPrimary"
                onClick={() => s.setImportOpen(true)}
                disabled={s.saving}
                className="gap-1.5"
                data-testid="schedule-import-pdf-btn"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t("sched_import_pdf")}</span>
              </Button>

              <Button
                type="button"
                variant="pillSecondary"
                onClick={() => {
                  s.setEditingEntry(null);
                  s.setManualOpen(true);
                }}
                disabled={s.saving}
                className="gap-1.5"
                data-testid="schedule-add-class-btn"
              >
                <Plus className="h-3.5 w-3.5 text-slate-500" />
                <span>{t("sched_add_class")}</span>
              </Button>

              <Button
                type="button"
                variant="pillSecondary"
                onClick={() => setCalendarDialogOpen(true)}
                disabled={!hasEntries}
                className="gap-1.5"
                data-testid="schedule-export-ics-btn"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-slate-500" />
                <span>{t("cal_add_to_calendar")}</span>
              </Button>

              {s.schedule?.sourceFileId && (
                <FileViewButton
                  fileId={s.schedule.sourceFileId}
                  testid="schedule-source-pdf-btn"
                  className="inline-flex min-h-10 sm:h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <span>{t("sched_source_pdf")}</span>
                </FileViewButton>
              )}

              {s.schedule && (
                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => s.setClearConfirmOpen(true)}
                  disabled={s.saving}
                  className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  data-testid="schedule-clear-btn"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("sched_clear_schedule")}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="pillSecondary"
                size="icon"
                shape="pill"
                onClick={() => void s.reload()}
                title={t("dash_refresh")}
                aria-label={t("dash_refresh")}
                className="text-slate-600 hover:text-slate-900"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${s.refreshing ? "animate-spin" : ""}`} />
              </Button>
            </>
          ) : null
        }
      />

      {/* 2. Empty State when Admin has not activated any AcademicTerm */}
      {!s.currentTerm ? (
        <EmptyState
          icon={CalendarDays}
          title={t("sched_no_active_term_title")}
          description={t("sched_no_active_term_desc")}
        />
      ) : (
        <Tabs
          dir={dir}
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as ScheduleMainTab)}
          className="space-y-5"
        >
          <TabsList variant="pill">
            <TabsTrigger value="timetable" data-testid="schedule-tab-timetable">
              {t("sched_tab_timetable")}
            </TabsTrigger>
            <TabsTrigger value="exams" data-testid="schedule-tab-exams">
              <span>{t("sched_tab_my_exams")}</span>
              {examStats && examStats.conflictCount > 0 ? (
                <span className="ms-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {examStats.conflictCount}
                </span>
              ) : examStats && examStats.scheduledCount > 0 ? (
                <span className="ms-1.5 rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-primary tabular-nums">
                  {examStats.scheduledCount}
                </span>
              ) : null}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="timetable" className="mt-0 space-y-5">
            {/* 3. Summary KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <KpiCard
              label={t("sched_kpi_courses")}
              value={s.metrics.courseCount}
              subValue={`/ ${s.metrics.sessionCount} ${t("sched_sessions_unit")}`}
              icon={BookOpen}
              iconContainerClassName="bg-blue-50 text-primary"
            />
            <KpiCard
              label={t("sched_kpi_credits")}
              value={s.metrics.totalCredits}
              subValue={t("sched_credits_unit")}
              icon={GraduationCap}
              iconContainerClassName="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              label={t("sched_kpi_earliest_today")}
              value={
                <span dir="ltr" className="inline-block">
                  {s.metrics.todayEarliest ?? "—"}
                </span>
              }
              meta={t(DAY_LABEL_KEYS[s.metrics.todayDayOfWeek].full)}
              icon={Clock}
              iconContainerClassName="bg-sky-50 text-sky-600"
            />
            <KpiCard
              label={t("sched_kpi_latest_today")}
              value={
                <span dir="ltr" className="inline-block">
                  {s.metrics.todayLatest ?? "—"}
                </span>
              }
              meta={
                s.metrics.todayClassCount > 0
                  ? `${s.metrics.todayClassCount} ${t("sched_sessions_unit")}`
                  : t("sched_no_classes_today")
              }
              icon={CalendarPlus}
              iconContainerClassName="bg-amber-50 text-amber-600"
            />
          </div>

          {/* 4. Dormitory Bus Transport Toggle Card */}
          <div className="flex flex-col gap-3 rounded-[20px] border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 shadow-card">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
                <Bus className="h-5 w-5" />
              </div>
              <div className="min-w-0 text-start">
                <p className="text-sm font-semibold text-slate-900">
                  {t("sched_needs_transport_label")}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t("sched_needs_transport_desc")}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-medium text-slate-600">
                {(s.schedule?.needsTransport ?? true)
                  ? t("sched_transport_on")
                  : t("sched_transport_off")}
              </span>
              <Switch
                checked={s.schedule?.needsTransport ?? true}
                disabled={s.saving}
                onCheckedChange={(checked) => void s.handleToggleTransport(checked)}
                aria-label={t("sched_needs_transport_label")}
                data-testid="schedule-transport-switch"
              />
            </div>
          </div>

          {/* 4b. Upcoming Ta'liq Dirosah / Campus Day Override Banner (today .. +7d) */}
          {upcomingOverrides.length > 0 && (
            <div className="space-y-2" data-testid="schedule-campus-override-banner">
              {upcomingOverrides.map((ov) => {
                const isToday = ov.date === todayIso;
                const title = lang === "ar" ? ov.titleAr || ov.titleEn : ov.titleEn || ov.titleAr;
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
                  >
                    <CloudLightning className="h-4 w-4" />
                    <div className="space-y-1 text-start">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                        <span>{t("sched_ov_student_banner_title")}</span>
                        {isToday && (
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold">
                            {t("sched_ov_student_today_tag")}
                          </span>
                        )}
                        <span dir="ltr" className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-mono tabular-nums">
                          {ov.date}
                        </span>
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
                  </Alert>
                );
              })}
            </div>
          )}

          {/* 5. Non-blocking Overlap Warning Banner */}
          {s.overlaps.length > 0 && (
            <Alert variant="warning" size="slim" data-testid="schedule-overlap-alert">
              <AlertTriangle className="h-4 w-4" />
              <div className="space-y-1 text-xs text-amber-900">
                <p className="font-semibold">{t("sched_overlap_warning_title")}</p>
                <ul className="space-y-0.5 text-amber-800">
                  {s.overlaps.map((ov, idx) => (
                    <li key={idx} className="tabular-nums">
                      • {t(DAY_LABEL_KEYS[ov.dayOfWeek].full)} (
                      <span dir="ltr" className="inline-block">
                        {formatMinuteTo24h(ov.overlapStartMinute)}–
                        {formatMinuteTo24h(ov.overlapEndMinute)}
                      </span>
                      ): {ov.courseA ?? `#${ov.indexA + 1}`} &amp; {ov.courseB ?? `#${ov.indexB + 1}`}
                    </li>
                  ))}
                </ul>
              </div>
            </Alert>
          )}

          {/* 6. Weekly Grid or Empty State */}
          {hasEntries ? (
            <WeeklyTimetableGrid
              entries={entries}
              overlaps={s.overlaps}
              onSelectEntry={(entry) => {
                s.setEditingEntry(entry);
                s.setManualOpen(true);
              }}
            />
          ) : (
            <EmptyState
              icon={CalendarDays}
              title={t("sched_empty_title")}
              description={t("sched_empty_desc")}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="pillPrimary"
                    onClick={() => s.setImportOpen(true)}
                    className="gap-1.5"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t("sched_import_pdf")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="pillSecondary"
                    onClick={() => {
                      s.setEditingEntry(null);
                      s.setManualOpen(true);
                    }}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("sched_add_class")}</span>
                  </Button>
                </div>
              }
            />
          )}
          </TabsContent>

          <TabsContent value="exams" className="mt-0">
            <MyExamsTab
              termId={effectiveTermId}
              termCode={s.currentTerm.code}
              termName={termName}
              onStatsUpdated={handleExamStatsUpdated}
            />
          </TabsContent>
        </Tabs>
      )}

      {/* 7. Dialogs */}
      <ImportSchedulePdfDialog
        open={s.importOpen}
        onOpenChange={s.setImportOpen}
        saving={s.saving}
        hasExistingSchedule={hasEntries}
        onSaveImport={s.handleSaveImport}
      />

      <ManualClassDialog
        open={s.manualOpen}
        onOpenChange={(next) => {
          s.setManualOpen(next);
          if (!next) s.setEditingEntry(null);
        }}
        editingEntry={s.editingEntry}
        saving={s.saving}
        exceptionBusy={s.exceptionBusy}
        onSubmit={s.handleSaveManualEntry}
        onDelete={s.handleDeleteEntry}
        onAddException={s.handleAddException}
        onDeleteException={s.handleDeleteException}
      />

      <CalendarExportDialog
        open={calendarDialogOpen}
        onOpenChange={setCalendarDialogOpen}
        termName={termName}
        termCode={s.currentTerm?.code}
        termStartDate={s.currentTerm?.startDate}
        termEndDate={s.currentTerm?.endDate}
        entries={entries}
      />

      <ConfirmDialog
        open={s.clearConfirmOpen}
        onOpenChange={s.setClearConfirmOpen}
        title={t("sched_clear_confirm_title")}
        description={t("sched_clear_confirm_desc")}
        confirmLabel={t("sched_clear_schedule")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={s.saving}
        onConfirm={() => void s.handleClearSchedule()}
      />
    </div>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<SchedulePageSkeleton />}>
      <SchedulePageInner />
    </Suspense>
  );
}
