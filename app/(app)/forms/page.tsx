"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { formStatus, type FormLifecycleStatus } from "@/lib/forms/schedule";
import type { AdminFormDto, StudentFormDto } from "./_lib/types";
import { FormsPageSkeleton } from "./_components/FormsPageSkeleton";
import { ShareQrDialog } from "./_components/ShareQrDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowRight,
  Check,
  ClipboardList,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

type AdminFilter = "all" | FormLifecycleStatus;
type StudentFilter = "all" | "open" | "submitted";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA-u-ca-gregory",
  en: "en-US",
};

export default function FormsPage() {
  const { t, lang } = useI18n();
  const { user, hasAnyScope, hasScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const isStaff = workspaceMode === "staff" && hasAnyScope(["forms:read", "forms:manage"]);
  const canManageForms = workspaceMode === "staff" && hasScope("forms:manage");
  const isAdmin = !!user && user.role === "admin";

  const [adminForms, setAdminForms] = useState<AdminFormDto[]>([]);
  const [studentForms, setStudentForms] = useState<StudentFormDto[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [query, setQuery] = useState("");
  const [adminFilter, setAdminFilter] = useState<AdminFilter>("all");
  const [studentFilter, setStudentFilter] = useState<StudentFilter>("all");
  const [sharing, setSharing] = useState<AdminFormDto | null>(null);
  const [deleting, setDeleting] = useState<AdminFormDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setRetrying(true);
    setLoadError(null);
    try {
      const { data } = await api.get("/forms", {
        params: isStaff ? { view: "staff" } : undefined,
      });
      if (isStaff) setAdminForms(data);
      else setStudentForms(data);
      setLoaded(true);
    } catch (err) {
      const msg = formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined);
      if (loaded) {
        toast.error(msg);
      } else {
        setLoadError(msg);
      }
    } finally {
      setRetrying(false);
    }
  }, [isStaff, loaded]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get("/forms", {
        params: isStaff ? { view: "staff" } : undefined,
      })
      .then(({ data }) => {
        if (!active) return;
        if (isStaff) setAdminForms(data);
        else setStudentForms(data);
        setLoadError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (!active) return;
        const msg = formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined);
        setLoadError(msg);
      })
      .finally(() => {
        if (active) setRetrying(false);
      });
    return () => {
      active = false;
    };
  }, [user, isStaff, reloadTick]);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    setLoadError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const adminCounts = useMemo(() => {
    const counts = { all: adminForms.length, published: 0, draft: 0, closed: 0, scheduled: 0 };
    for (const f of adminForms) {
      const st = formStatus(f);
      counts[st] += 1;
    }
    return counts;
  }, [adminForms]);

  const filteredAdminForms = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return adminForms.filter((f) => {
      const st = formStatus(f);
      if (adminFilter !== "all" && st !== adminFilter) return false;
      if (q && !f.title.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }, [adminForms, adminFilter, query]);

  const studentCounts = useMemo(() => {
    let open = 0;
    let submitted = 0;
    for (const f of studentForms) {
      if (f.schedule.state === "open") open += 1;
      if (f.mySubmitted) submitted += 1;
    }
    return { all: studentForms.length, open, submitted };
  }, [studentForms]);

  const filteredStudentForms = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return studentForms.filter((f) => {
      if (studentFilter === "open" && f.schedule.state !== "open") return false;
      if (studentFilter === "submitted" && !f.mySubmitted) return false;
      if (
        q &&
        !f.title.toLocaleLowerCase().includes(q) &&
        !(f.description ?? "").toLocaleLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [studentForms, studentFilter, query]);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/forms/${encodeURIComponent(deleting.id)}`);
      toast.success(t("delete") + " ✓");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setDeleteBusy(false);
    }
  }

  if (user === null) return <FormsPageSkeleton />;
  if (!loaded && loadError) {
    return (
      <div className="w-full space-y-5" data-testid="forms-page">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <h1 className="type-page-title font-bold tracking-tight text-slate-900">{t("forms")}</h1>
        </div>
        <ErrorState message={loadError} onRetry={handleRetry} retrying={retrying} />
      </div>
    );
  }
  if (!loaded) return <FormsPageSkeleton />;

  const locale = DATE_LOCALE[lang] ?? "en-US";
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
    });

  const adminFilterTabs: [AdminFilter, string, number][] = [
    ["all", t("all"), adminCounts.all],
    ["published", t("form_published"), adminCounts.published],
    ["draft", t("form_draft"), adminCounts.draft],
    ["closed", t("form_closed"), adminCounts.closed],
  ];

  const studentFilterTabs: [StudentFilter, string, number][] = [
    ["all", t("all"), studentCounts.all],
    ["open", t("form_filter_open"), studentCounts.open],
    ["submitted", t("submitted"), studentCounts.submitted],
  ];

  const hasAdminFilters = query.trim().length > 0 || adminFilter !== "all";
  const hasStudentFilters = query.trim().length > 0 || studentFilter !== "all";

  return (
    <div className="w-full space-y-5" data-testid="forms-page">
      {/* Minimal v2.1 Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">{t("forms")}</h1>

        {canManageForms && (
          <Button asChild variant="pillPrimary" className="gap-1.5" data-testid="new-form-btn">
            <Link href="/forms/new">
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">{t("form_new_short")}</span>
              <span className="hidden sm:inline">{t("new_form")}</span>
            </Link>
          </Button>
        )}
      </div>

      {isStaff ? (
        <>
          {/* Unified Toolbar Card (Desktop Pill Tabs + Mobile FilterPopover) */}
          <div className="flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-border bg-white p-3 sm:px-4 shadow-card">
            <div className="relative flex-1 min-w-0 sm:max-w-sm">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("form_search_placeholder")}
                className="w-full rounded-full border-transparent bg-slate-100/80 ps-9 pe-9 shadow-none focus-visible:border-slate-200 focus-visible:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("clear_filters")}
                  className="absolute end-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Desktop Pill Status Tabs with counts */}
            <div className="hidden sm:block sm:ms-auto">
              <Tabs value={adminFilter} onValueChange={(v) => setAdminFilter(v as AdminFilter)}>
                <TabsList variant="pill">
                  {adminFilterTabs.map(([key, label, count]) => (
                    <TabsTrigger key={key} value={key} className="gap-1.5">
                      <span>{label}</span>
                      <span dir="ltr" className="text-[11px] opacity-65 tabular-nums">
                        {count}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            {/* Mobile FilterPopover (zero tab wrapping) */}
            <div className="shrink-0 sm:hidden">
              <FilterPopover
                activeCount={adminFilter !== "all" ? 1 : 0}
                onReset={() => setAdminFilter("all")}
                testId="forms-mobile-filter"
              >
                <div className="space-y-1.5">
                  <label className="type-label font-medium text-slate-600 block">
                    {t("status")}
                  </label>
                  <Select
                    value={adminFilter}
                    onValueChange={(v) => setAdminFilter(v as AdminFilter)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {adminFilterTabs.map(([key, label, count]) => (
                        <SelectItem key={key} value={key}>
                          {label} ({count})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FilterPopover>
            </div>
          </div>

          {filteredAdminForms.length === 0 ? (
            <div className="rounded-card border border-border bg-white p-6 shadow-card">
              <EmptyState
                icon={ClipboardList}
                title={t("no_data")}
                action={
                  hasAdminFilters ? (
                    <Button
                      type="button"
                      variant="pillSecondary"
                      onClick={() => {
                        setQuery("");
                        setAdminFilter("all");
                      }}
                    >
                      {t("clear_filters")}
                    </Button>
                  ) : adminForms.length === 0 ? (
                    <Button asChild variant="pillPrimary" className="gap-1.5">
                      <Link href="/forms/new">
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t("new_form")}</span>
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredAdminForms.map((f) => {
                const st = formStatus(f);
                const summaryParts = [
                  t("university_id"),
                  ...f.fields.slice(0, 2).map((x) => x.label),
                ];
                const quotaPct =
                  f.maxResponses && f.maxResponses > 0
                    ? Math.min(100, Math.round((f.submissionCount / f.maxResponses) * 100))
                    : null;
                const barTone =
                  st === "closed"
                    ? "bg-slate-400"
                    : quotaPct !== null && quotaPct >= 90
                      ? "bg-amber-500"
                      : "bg-emerald-500";

                return (
                  <div
                    key={f.id}
                    className="flex flex-col justify-between gap-4 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card transition-colors hover:border-slate-300/80"
                  >
                    <div className="space-y-2.5">
                      {/* Title + Dot StatusBadge */}
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="type-body sm:text-[15.5px] font-bold tracking-tight text-slate-900 leading-snug line-clamp-1">
                          {f.title}
                        </h2>
                        <StatusBadge
                          status={st}
                          tone={st === "draft" ? "warning" : undefined}
                          dot
                          className="shrink-0"
                        />
                      </div>

                      {/* Fields summary */}
                      <p className="type-meta text-slate-500 line-clamp-1">
                        {summaryParts.join(lang === "ar" ? "، " : ", ")}
                      </p>

                      {/* Date · Responses + GPS chip */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 type-meta font-medium text-slate-500 tabular-nums">
                          <span dir="ltr">{formatDate(f.createdAt)}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-slate-700">
                            <span dir="ltr" className="tabular-nums">
                              {f.maxResponses != null
                                ? `${f.submissionCount} / ${f.maxResponses}`
                                : f.submissionCount}
                            </span>{" "}
                            {t("responses_count")}
                          </span>
                        </div>

                        {f.useLocation && (
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 tabular-nums"
                          >
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>
                              {f.radius}
                              {t("form_meter_unit")}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Subtle Quota Progress Bar or Unlimited Label */}
                      {quotaPct !== null ? (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${barTone}`}
                            style={{ width: `${quotaPct}%` }}
                          />
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          {t("form_unlimited_responses")}
                        </p>
                      )}
                    </div>

                    {/* Clean Action Footer */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
                      {canManageForms && (
                        <Button asChild variant="pillSecondary" size="sm">
                          <Link href={`/forms/${f.id}`}>{t("form_manage")}</Link>
                        </Button>
                      )}
                      <Button asChild variant="pillSecondary" size="sm">
                        <Link href={`/forms/${f.id}/responses`}>{t("view_responses")}</Link>
                      </Button>
                      {canManageForms && (
                        <Button
                          type="button"
                          variant={st === "closed" ? "secondary" : "pillPrimary"}
                          shape="pill"
                          size="sm"
                          disabled={st === "closed"}
                          onClick={() => setSharing(f)}
                          className={st === "closed" ? "text-slate-400" : undefined}
                        >
                          {t("form_share_native")}
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          shape="pill"
                          onClick={() => setDeleting(f)}
                          aria-label={t("delete")}
                          title={t("delete")}
                          className="ms-auto h-8 w-8 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {sharing && (
            <ShareQrDialog
              open={!!sharing}
              onOpenChange={(o) => !o && setSharing(null)}
              formId={sharing.id}
              title={sharing.title}
              draft={sharing.draft}
            />
          )}

          <ConfirmDialog
            open={!!deleting}
            onOpenChange={(o) => !o && setDeleting(null)}
            title={t("form_delete_confirm_title")}
            description={t("form_delete_confirm_desc")}
            confirmLabel={t("delete")}
            cancelLabel={t("cancel")}
            variant="destructive"
            loading={deleteBusy}
            onConfirm={handleDelete}
          />
        </>
      ) : (
        /* Student View */
        <>
          {/* Student Unified Toolbar Card */}
          <div className="flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-border bg-white p-3 sm:px-4 shadow-card">
            <div className="relative flex-1 min-w-0 sm:max-w-sm">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("form_search_placeholder")}
                className="w-full rounded-full border-transparent bg-slate-100/80 ps-9 pe-9 shadow-none focus-visible:border-slate-200 focus-visible:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("clear_filters")}
                  className="absolute end-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="hidden sm:block sm:ms-auto">
              <Tabs
                value={studentFilter}
                onValueChange={(v) => setStudentFilter(v as StudentFilter)}
              >
                <TabsList variant="pill">
                  {studentFilterTabs.map(([key, label, count]) => (
                    <TabsTrigger key={key} value={key} className="gap-1.5">
                      <span>{label}</span>
                      <span dir="ltr" className="text-[11px] opacity-65 tabular-nums">
                        {count}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div className="shrink-0 sm:hidden">
              <FilterPopover
                activeCount={studentFilter !== "all" ? 1 : 0}
                onReset={() => setStudentFilter("all")}
                testId="forms-student-mobile-filter"
              >
                <div className="space-y-1.5">
                  <label className="type-label font-medium text-slate-600 block">
                    {t("status")}
                  </label>
                  <Select
                    value={studentFilter}
                    onValueChange={(v) => setStudentFilter(v as StudentFilter)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {studentFilterTabs.map(([key, label, count]) => (
                        <SelectItem key={key} value={key}>
                          {label} ({count})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FilterPopover>
            </div>
          </div>

          {filteredStudentForms.length === 0 ? (
            <div className="rounded-card border border-border bg-white p-6 shadow-card">
              <EmptyState
                icon={ClipboardList}
                title={t("no_data")}
                action={
                  hasStudentFilters ? (
                    <Button
                      type="button"
                      variant="pillSecondary"
                      onClick={() => {
                        setQuery("");
                        setStudentFilter("all");
                      }}
                    >
                      {t("clear_filters")}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredStudentForms.map((f) => {
                const st: FormLifecycleStatus =
                  f.schedule.state === "open"
                    ? "published"
                    : f.schedule.state === "notOpen"
                      ? "scheduled"
                      : "closed";
                const canFill = st === "published" && !f.mySubmitted && !f.isFull;
                const canEdit =
                  st === "published" && f.mySubmitted && f.allowEditResponse && !f.useLocation;
                const questionCount = (f.fieldCount ?? 0) + 1;

                return (
                  <div
                    key={f.id}
                    className="flex flex-col justify-between gap-4 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card transition-colors hover:border-slate-300/80"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="type-body sm:text-[15.5px] font-bold tracking-tight text-slate-900 leading-snug">
                          {f.title}
                        </h2>
                        <StatusBadge
                          status={st}
                          label={st === "published" ? t("form_filter_open") : undefined}
                          dot
                          className="shrink-0"
                        />
                      </div>

                      {f.description && (
                        <p className="type-meta text-slate-500 line-clamp-2 leading-relaxed">
                          {f.description}
                        </p>
                      )}

                      {(f.mySubmitted || (f.isFull && !f.mySubmitted) || f.useLocation) && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {f.mySubmitted && (
                            <StatusBadge tone="info" label={t("submitted")} dot />
                          )}
                          {f.isFull && !f.mySubmitted && (
                            <StatusBadge
                              tone="destructive"
                              label={t("form_quota_full_badge")}
                              dot
                            />
                          )}
                          {f.useLocation && (
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums"
                            >
                              <MapPin className="h-3 w-3 shrink-0 text-slate-500" />
                              <span>
                                {f.radius}
                                {t("form_meter_unit")}
                              </span>
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-400 tabular-nums">
                        {f.closesAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>
                              {t("closes_at_label")}{" "}
                              <span dir="ltr">{formatShortDate(f.closesAt)}</span>
                            </span>
                          </span>
                        )}
                        {f.closesAt && <span aria-hidden="true">·</span>}
                        <span>
                          {questionCount} {t("questions_count_label")}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3.5">
                      {canFill ? (
                        <Button asChild variant="pillPrimary" className="w-full gap-1.5">
                          <Link href={`/f/${f.id}`}>
                            <span>{t("fill_out_form")}</span>
                            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                          </Link>
                        </Button>
                      ) : canEdit ? (
                        <Button asChild variant="pillSecondary" className="w-full gap-1.5">
                          <Link href={`/f/${f.id}`}>
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{t("form_edit_response_btn")}</span>
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          shape="pill"
                          disabled
                          className="w-full gap-1.5 text-xs font-semibold text-slate-500"
                        >
                          {f.mySubmitted && <Check className="h-3.5 w-3.5" />}
                          <span>
                            {f.mySubmitted
                              ? t("submitted")
                              : f.isFull
                                ? t("form_quota_full_badge")
                                : t("form_closed")}
                          </span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
