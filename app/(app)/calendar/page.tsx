"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import {
  ArrowRight,
  Bus,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  MapPin,
  Palmtree,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  type AcademicCalendarCategoryValue,
} from "@/lib/calendar/calendar-validation";
import type { AcademicCalendarEventDto } from "@/lib/server/calendar";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { KpiCard } from "@/components/shared/KpiCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { CardBlock, CardBlocks, PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL_KEY,
  CATEGORY_STYLE,
  formatActiveClosesIn,
  formatEventCountdown,
  formatGregorianShortRange,
  formatMonthGroupLabel,
  formatResumeDayShort,
  isExternalHttpsUrl,
  TRANSPORT_ACTION_LABEL_KEY,
  type CalendarListResponse,
} from "./_lib/calendar-ui";
import { CalendarEventModal } from "./_components/CalendarEventModal";
import { CalendarExportModal } from "./_components/CalendarExportModal";
import { CalendarFetchUohModal } from "./_components/CalendarFetchUohModal";
import { CalendarImportModal } from "./_components/CalendarImportModal";
import { CalendarMonthView } from "./_components/CalendarMonthView";

type CategoryFilter = "ALL" | AcademicCalendarCategoryValue;
type ViewMode = "agenda" | "month";

const ALL_YEARS_VALUE = "__all__";

interface TermOption {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
}

interface FormOption {
  id: string;
  title: string;
  draft?: boolean;
}

export default function AcademicCalendarPage() {
  const { t, lang, dir } = useI18n();
  const { user, hasScope, hasAnyScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const isStaff = workspaceMode === "staff" && hasScope("calendar:manage");
  const isAdmin = Boolean(user && user.role === "admin");
  const isStudent = !isStaff;
  const canLoadStaffForms = workspaceMode === "staff" && hasAnyScope(["forms:read", "forms:manage"]);

  const [events, setEvents] = useState<AcademicCalendarEventDto[]>([]);
  const [academicYears, setAcademicYears] = useState<string[]>([]);
  const [todayDate, setTodayDate] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>(ALL_YEARS_VALUE);
  const [yearInitialized, setYearInitialized] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("agenda");

  const [terms, setTerms] = useState<TermOption[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);

  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Modals & ConfirmDialogs
  const [exportOpen, setExportOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicCalendarEventDto | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [fetchUohOpen, setFetchUohOpen] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState<AcademicCalendarEventDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [clearYearOpen, setClearYearOpen] = useState(false);
  const [clearYearBusy, setClearYearBusy] = useState(false);

  const loadCalendar = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const params = new URLSearchParams();
    if (selectedYear && selectedYear !== ALL_YEARS_VALUE) {
      params.set("academicYear", selectedYear);
    }
    if (isStaff) {
      params.set("includeUnpublished", "true");
    }
    const qs = params.toString();

    api
      .get<CalendarListResponse>(`/calendar${qs ? `?${qs}` : ""}`)
      .then(({ data }) => {
        if (!active) return;
        setEvents(data.events);
        setAcademicYears(data.academicYears);
        setTodayDate(data.todayDate);
        if (!yearInitialized && data.academicYears.length > 0) {
          setSelectedYear(data.academicYears[0]);
          setYearInitialized(true);
        }
        setLoadError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (!active) return;
        const msg = formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined);
        if (loaded) toast.error(msg);
        else setLoadError(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, selectedYear, isStaff, reloadTick, yearInitialized, loaded]);

  // Load terms & forms lists for Admin/Staff Add/Edit modal
  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    Promise.all([
      isAdmin ? api.get<{ terms?: TermOption[] }>("/academic-terms").catch(() => ({ data: { terms: [] } })) : Promise.resolve({ data: { terms: [] } }),
      canLoadStaffForms
        ? api.get<FormOption[]>("/forms", { params: { view: "staff" } }).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ]).then(([termsRes, formsRes]) => {
      if (!active) return;
      setTerms(Array.isArray(termsRes.data?.terms) ? termsRes.data.terms : []);
      setForms(Array.isArray(formsRes.data) ? formsRes.data : []);
    });
    return () => {
      active = false;
    };
  }, [isStaff, isAdmin, canLoadStaffForms]);

  // Summary KPIs computed from loaded events
  const summaryStats = useMemo(() => {
    const openNowCount = events.filter((e) => e.isPublished && e.status === "ACTIVE").length;
    const nextHoliday =
      events.find(
        (e) =>
          e.isPublished &&
          e.category === "HOLIDAY" &&
          (e.status === "ACTIVE" || e.status === "UPCOMING"),
      ) ?? null;
    const upcomingDormEventsCount = events.filter(
      (e) =>
        e.isPublished &&
        e.category === "DORM_EVENT" &&
        (e.status === "ACTIVE" || e.status === "UPCOMING"),
    ).length;

    return { openNowCount, nextHoliday, upcomingDormEventsCount };
  }, [events]);

  // Filtered list for Agenda / Month
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (selectedYear !== ALL_YEARS_VALUE && ev.academicYear !== selectedYear) return false;
      if (categoryFilter !== "ALL" && ev.category !== categoryFilter) return false;
      if (!showPast && viewMode === "agenda" && ev.status === "PAST") return false;
      if (q) {
        const hay = [
          ev.titleEn,
          ev.titleAr,
          ev.descriptionEn ?? "",
          ev.descriptionAr ?? "",
          ev.location ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, selectedYear, categoryFilter, showPast, viewMode, searchQuery]);

  // Chronological monthly groups for Agenda View
  const monthlyGroups = useMemo(() => {
    const map = new Map<string, AcademicCalendarEventDto[]>();
    for (const ev of filteredEvents) {
      const ym = ev.startDate.slice(0, 7);
      const list = map.get(ym) ?? [];
      list.push(ev);
      map.set(ym, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filteredEvents]);

  const handleDeleteEvent = async () => {
    if (!deletingEvent) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/calendar/${encodeURIComponent(deletingEvent.id)}`);
      toast.success(t("cal_deleted_toast"));
      setDeletingEvent(null);
      await loadCalendar();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleClearYear = async () => {
    if (!selectedYear || selectedYear === ALL_YEARS_VALUE) return;
    setClearYearBusy(true);
    try {
      const { data } = await api.delete<{ deletedCount: number }>(
        `/calendar?academicYear=${encodeURIComponent(selectedYear)}`,
      );
      toast.success(
        t("cal_cleared_year_toast")
          .replace("{count}", String(data.deletedCount))
          .replace("{year}", selectedYear),
      );
      setClearYearOpen(false);
      setSelectedYear(ALL_YEARS_VALUE);
      setYearInitialized(false);
      loadCalendar();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setClearYearBusy(false);
    }
  };

  if (user === null || (!loaded && loading)) {
    return (
      <PageSkeleton title={t("cal_page_title")} actions={2} label={t("loading")}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <CardBlocks count={3} className="h-28" />
        </div>
        <CardBlock className="h-24" />
        <div className="space-y-3">
          <CardBlocks count={3} className="h-32" />
        </div>
      </PageSkeleton>
    );
  }

  if (!loaded && loadError) {
    return (
      <div className="mx-auto max-w-[1200px] space-y-5" data-testid="calendar-page">
        <PageHeader title={t("cal_page_title")} subtitle={t("cal_page_subtitle")} />
        <ErrorState
          title={t("cal_load_error_title")}
          message={loadError || t("cal_load_error_desc")}
          onRetry={() => void loadCalendar()}
          retrying={loading}
        />
      </div>
    );
  }

  const activeYearForActions =
    selectedYear !== ALL_YEARS_VALUE ? selectedYear : academicYears[0] || "1448";
  const canClearSelectedYear =
    isAdmin &&
    selectedYear !== ALL_YEARS_VALUE &&
    events.some((e) => e.academicYear === selectedYear);

  const nextHolidayTitle = summaryStats.nextHoliday
    ? lang === "ar"
      ? summaryStats.nextHoliday.titleAr
      : summaryStats.nextHoliday.titleEn
    : t("cal_kpi_no_upcoming_holiday");
  const nextHolidayValue = summaryStats.nextHoliday
    ? summaryStats.nextHoliday.status === "ACTIVE"
      ? t("cal_status_today")
      : formatEventCountdown(summaryStats.nextHoliday.daysUntilStart, lang, t)
    : "—";

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="calendar-page">
      {/* 1. Page Header & Toolbar Actions */}
      <PageHeader
        title={t("cal_page_title")}
        subtitle={t("cal_page_subtitle")}
        actions={
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            {/* Academic Year Selector */}
            {academicYears.length > 0 && (
              <Select value={selectedYear} onValueChange={setSelectedYear} dir={dir}>
                <SelectTrigger
                  className="w-full sm:w-[155px] rounded-full bg-white border-slate-200 shadow-control text-base sm:text-xs font-semibold min-h-10 sm:h-9"
                  data-testid="calendar-year-select"
                >
                  <SelectValue placeholder={t("cal_year_label")} />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value={ALL_YEARS_VALUE}>{t("cal_all_years")}</SelectItem>
                  {academicYears.map((yr) => (
                    <SelectItem key={yr} value={yr}>
                      {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Add to Calendar (.ics) for ALL roles */}
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => setExportOpen(true)}
              disabled={events.length === 0}
              className="gap-1.5"
              data-testid="calendar-add-to-cal-btn"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-slate-600" />
              <span>{t("cal_add_to_calendar")}</span>
            </Button>

            {/* Staff & Admin Management Actions */}
            {isStaff && (
              <>
                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => setImportOpen(true)}
                  className="gap-1.5"
                  data-testid="calendar-import-btn"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t("cal_import_btn")}</span>
                </Button>

                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => setFetchUohOpen(true)}
                  className="gap-1.5"
                  data-testid="calendar-fetch-uoh-btn"
                >
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  <span>{t("cal_fetch_uoh_btn")}</span>
                </Button>

                <Button
                  type="button"
                  variant="pillPrimary"
                  onClick={() => {
                    setEditingEvent(null);
                    setEventModalOpen(true);
                  }}
                  className="gap-1.5"
                  data-testid="calendar-add-event-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("cal_add_event")}</span>
                </Button>
              </>
            )}

            {/* Admin-Only Bulk Clear Year */}
            {canClearSelectedYear && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setClearYearOpen(true)}
                className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                data-testid="calendar-clear-year-btn"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t("cal_clear_year_btn")}</span>
              </Button>
            )}
          </div>
        }
      />

      {/* 2. Active & Upcoming Summary Strip (3 KPI Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard
          label={t("cal_kpi_open_now")}
          value={summaryStats.openNowCount}
          meta={t("cal_kpi_open_now_sub")}
          icon={Clock}
          iconContainerClassName="bg-amber-50 text-amber-600"
        />
        <KpiCard
          label={t("cal_kpi_next_holiday")}
          value={nextHolidayValue}
          meta={nextHolidayTitle}
          icon={Palmtree}
          iconContainerClassName="bg-emerald-50 text-emerald-600"
          onClick={() => setCategoryFilter("HOLIDAY")}
        />
        <KpiCard
          label={t("cal_kpi_dorm_events")}
          value={summaryStats.upcomingDormEventsCount}
          meta={t("cal_kpi_dorm_events_sub")}
          icon={Sparkles}
          iconContainerClassName="bg-sky-50 text-sky-600"
          onClick={() => setCategoryFilter("DORM_EVENT")}
        />
      </div>

      {/* 3. Filter Pills, Search, Show Past Toggle & Agenda/Month Switcher */}
      <Card className="p-4 sm:p-5 space-y-3.5">
        {/* Horizontal scroll-friendly category pills */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          data-testid="calendar-category-filters"
        >
          {(["ALL", ...ACADEMIC_CALENDAR_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "inline-flex h-9 sm:h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900",
                )}
                data-testid={`calendar-filter-${cat.toLowerCase()}`}
              >
                {cat !== "ALL" && (
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      active ? "bg-white/90" : CATEGORY_STYLE[cat].dot,
                    )}
                  />
                )}
                <span>{cat === "ALL" ? t("cal_cat_all") : t(CATEGORY_LABEL_KEY[cat])}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Show Past + View Mode Switcher */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-1 min-w-0">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("cal_search_placeholder")}
                className="rounded-full bg-slate-100/80 border-transparent ps-9 text-base sm:text-sm min-h-10 sm:h-9 focus-visible:bg-white focus-visible:border-slate-200"
                data-testid="calendar-search-input"
              />
            </div>

            {viewMode === "agenda" && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none px-1">
                <Checkbox
                  checked={showPast}
                  onCheckedChange={(v) => setShowPast(v === true)}
                  data-testid="calendar-show-past-toggle"
                />
                <span>{t("cal_show_past")}</span>
              </label>
            )}
          </div>

          {/* Agenda | Month Segmented Switcher */}
          <div className="inline-flex w-full sm:w-auto items-center gap-1 rounded-full bg-slate-100 p-1 shrink-0">
            {(
              [
                { key: "agenda", label: t("cal_view_agenda") },
                { key: "month", label: t("cal_view_month") },
              ] as const
            ).map((opt) => {
              const active = viewMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setViewMode(opt.key)}
                  className={cn(
                    "flex-1 sm:flex-initial h-8 sm:h-7 rounded-full px-3.5 text-xs transition-all whitespace-nowrap",
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "font-medium text-slate-600 hover:text-slate-900",
                  )}
                  data-testid={`calendar-view-${opt.key}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* 4. Main Content: Empty State | Month View | Chronological Monthly Agenda Timeline */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title={t("cal_empty_title")}
          description={t("cal_empty_desc")}
          action={
            isStaff ? (
              <Button
                type="button"
                variant="pillPrimary"
                onClick={() => setImportOpen(true)}
                className="gap-1.5"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{t("cal_import_btn")}</span>
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "month" ? (
        <CalendarMonthView
          events={filteredEvents}
          todayDate={todayDate}
          isStudent={isStudent}
        />
      ) : (
        <div className="space-y-6" data-testid="calendar-agenda-list">
          {monthlyGroups.map(([yearMonth, monthEvents]) => (
            <section key={yearMonth} className="space-y-3">
              <div className="flex items-center gap-2.5">
                <h2 className="type-section-title font-bold text-slate-900">
                  {formatMonthGroupLabel(yearMonth, lang)}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                  {monthEvents.length}
                </span>
              </div>

              <div className="space-y-3">
                {monthEvents.map((ev) => {
                  const title = lang === "ar" ? ev.titleAr || ev.titleEn : ev.titleEn || ev.titleAr;
                  const desc =
                    lang === "ar"
                      ? ev.descriptionAr || ev.descriptionEn
                      : ev.descriptionEn || ev.descriptionAr;
                  const catStyle = CATEGORY_STYLE[ev.category];
                  const hijriText = lang === "ar" ? ev.hijriRangeAr : ev.hijriRangeEn;
                  const gregorianText = formatGregorianShortRange(ev.startDate, ev.endDate, lang);
                  const isPast = ev.status === "PAST";
                  const actionLabel =
                    lang === "ar"
                      ? ev.actionLabelAr || ev.actionLabelEn || t("cal_open_link")
                      : ev.actionLabelEn || ev.actionLabelAr || t("cal_open_link");

                  // Status pill text & style
                  let statusLabel = t("cal_status_ended");
                  let statusClass = "border-slate-200 bg-slate-100 text-slate-600";
                  if (ev.status === "ACTIVE") {
                    statusLabel = formatActiveClosesIn(ev.daysUntilEnd, lang, t);
                    statusClass = "border-emerald-200 bg-emerald-50 text-emerald-700";
                  } else if (ev.status === "UPCOMING") {
                    statusLabel = formatEventCountdown(ev.daysUntilStart, lang, t);
                    statusClass = "border-blue-200 bg-blue-50 text-primary";
                  }
                  const displayResumeDate = ev.effectiveResumeDate ?? ev.resumeDate;

                  return (
                    <Card
                      key={ev.id}
                      className={cn(
                        "p-4 sm:p-5 border-s-4 transition-colors",
                        catStyle.accentBorder,
                        isPast && "opacity-65",
                      )}
                      data-testid={`calendar-event-card-${ev.id}`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        {/* Left/Start: Date Block + Main Details */}
                        <div className="min-w-0 flex-1 space-y-2 text-start">
                          {/* Badges Row */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2.5 py-0.5 type-badge font-semibold",
                                catStyle.badge,
                              )}
                            >
                              {t(CATEGORY_LABEL_KEY[ev.category])}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2.5 py-0.5 type-badge font-semibold tabular-nums",
                                statusClass,
                              )}
                            >
                              {statusLabel}
                            </span>
                            {isStaff && !ev.isPublished && (
                              <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 type-badge font-semibold text-slate-700">
                                {t("cal_badge_draft")}
                              </span>
                            )}
                            {isStaff && ev.suggestedTransportAction !== "NONE" && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 type-badge font-medium text-primary"
                                title={t(TRANSPORT_ACTION_LABEL_KEY[ev.suggestedTransportAction])}
                              >
                                <Bus className="h-3 w-3 shrink-0" />
                                <span className="truncate max-w-[180px]">
                                  {t(TRANSPORT_ACTION_LABEL_KEY[ev.suggestedTransportAction])}
                                </span>
                              </span>
                            )}
                          </div>

                          {/* Title & Description */}
                          <div>
                            <h3 className="text-base font-bold text-slate-900 leading-snug">
                              {title}
                            </h3>
                            {desc && (
                              <p className="mt-1 type-body text-slate-600 leading-relaxed">
                                {desc}
                              </p>
                            )}
                          </div>

                          {/* Gregorian + Hijri Dates + Location */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-meta text-slate-500">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 tabular-nums">
                              <CalendarDays className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span>{gregorianText}</span>
                            </span>
                            <span className="text-slate-300">•</span>
                            <span>{hijriText}</span>
                            {ev.location && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="inline-flex items-center gap-1 text-slate-600">
                                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span>{ev.location}</span>
                                </span>
                              </>
                            )}
                          </div>

                          {/* Classes Resume Date Pill */}
                          {displayResumeDate && (
                            <div className="pt-0.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-semibold text-emerald-800">
                                <Palmtree className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                <span>
                                  {t("cal_classes_resume_prefix")}{" "}
                                  {formatResumeDayShort(displayResumeDate, lang)}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Right/End: Registration CTA / Action Link + Staff Edit/Delete */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end">
                          {ev.linkedFormId ? (
                            isStudent && ev.hasSubmittedLinkedForm ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{t("cal_registered_badge")}</span>
                              </span>
                            ) : (
                              <Button asChild variant="pillPrimary" size="sm" className="gap-1.5">
                                <Link href={`/f/${ev.linkedFormId}`}>
                                  <span>{t("cal_register_now")}</span>
                                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                                </Link>
                              </Button>
                            )
                          ) : ev.actionUrl ? (
                            isExternalHttpsUrl(ev.actionUrl) ? (
                              <Button asChild variant="pillSecondary" size="sm" className="gap-1.5">
                                <a href={ev.actionUrl} target="_blank" rel="noopener noreferrer">
                                  <span>{actionLabel}</span>
                                  <ExternalLink className="h-3.5 w-3.5 rtl-flip" />
                                </a>
                              </Button>
                            ) : (
                              <Button asChild variant="pillSecondary" size="sm" className="gap-1.5">
                                <Link href={ev.actionUrl}>
                                  <span>{actionLabel}</span>
                                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                                </Link>
                              </Button>
                            )
                          ) : null}

                          {isStaff && (
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                shape="pill"
                                aria-label={t("cal_edit_event")}
                                title={t("cal_edit_event")}
                                onClick={() => {
                                  setEditingEvent(ev);
                                  setEventModalOpen(true);
                                }}
                                className="h-10 w-10 sm:h-9 sm:w-9 text-slate-500 hover:text-slate-900"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                shape="pill"
                                aria-label={t("cal_delete_event")}
                                title={t("cal_delete_event")}
                                onClick={() => setDeletingEvent(ev)}
                                className="h-10 w-10 sm:h-9 sm:w-9 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modals */}
      <CalendarExportModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        events={events}
        academicYear={selectedYear !== ALL_YEARS_VALUE ? selectedYear : academicYears[0] ?? null}
      />

      {isStaff && (
        <>
          <CalendarEventModal
            key={editingEvent?.id ?? (eventModalOpen ? "new-open" : "new-closed")}
            open={eventModalOpen}
            onOpenChange={setEventModalOpen}
            editingEvent={editingEvent}
            defaultAcademicYear={activeYearForActions}
            terms={terms}
            forms={forms}
            onSaved={loadCalendar}
          />

          <CalendarImportModal
            open={importOpen}
            onOpenChange={setImportOpen}
            onImported={loadCalendar}
          />

          <CalendarFetchUohModal
            open={fetchUohOpen}
            onOpenChange={setFetchUohOpen}
            onImported={loadCalendar}
          />

          <ConfirmDialog
            open={Boolean(deletingEvent)}
            onOpenChange={(next) => !next && setDeletingEvent(null)}
            title={t("cal_delete_confirm_title")}
            description={t("cal_delete_confirm_desc").replace(
              "{title}",
              deletingEvent
                ? lang === "ar"
                  ? deletingEvent.titleAr
                  : deletingEvent.titleEn
                : "",
            )}
            confirmLabel={t("delete")}
            cancelLabel={t("cancel")}
            variant="destructive"
            loading={deleteBusy}
            onConfirm={handleDeleteEvent}
          />
        </>
      )}

      {isAdmin && (
        <ConfirmDialog
          open={clearYearOpen}
          onOpenChange={setClearYearOpen}
          title={t("cal_clear_year_title").replace("{year}", selectedYear)}
          description={t("cal_clear_year_desc").replace("{year}", selectedYear)}
          confirmLabel={t("cal_clear_year_btn")}
          cancelLabel={t("cancel")}
          variant="destructive"
          loading={clearYearBusy}
          onConfirm={handleClearYear}
        />
      )}
    </div>
  );
}
