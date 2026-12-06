"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { formStatus, type FormLifecycleStatus } from "@/lib/forms/schedule";
import type { AdminFormDto, StudentFormDto } from "./_lib/types";
import { FormsPageSkeleton } from "./_components/FormsPageSkeleton";
import { ShareQrDialog } from "./_components/ShareQrDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Check,
  ClipboardList,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

type Filter = "all" | FormLifecycleStatus;

export default function FormsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const isAdmin = !!user && user.role === "admin";

  const [adminForms, setAdminForms] = useState<AdminFormDto[]>([]);
  const [studentForms, setStudentForms] = useState<StudentFormDto[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sharing, setSharing] = useState<AdminFormDto | null>(null);
  const [deleting, setDeleting] = useState<AdminFormDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setRetrying(true);
    setLoadError(null);
    try {
      const { data } = await api.get("/forms");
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
      .get("/forms")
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

  const filteredAdminForms = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return adminForms.filter((f) => {
      const st = formStatus(f);
      if (filter !== "all" && st !== filter) return false;
      if (q && !f.title.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }, [adminForms, filter, query]);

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
      <div className="mx-auto max-w-[1200px] space-y-5" data-testid="forms-page">
        <PageHeader
          title={t("forms")}
          subtitle={isStaff ? t("form_subtitle_admin") : t("form_subtitle_student")}
        />
        <ErrorState message={loadError} onRetry={handleRetry} retrying={retrying} />
      </div>
    );
  }
  if (!loaded) return <FormsPageSkeleton />;

  const filters: [Filter, string][] = [
    ["all", t("all")],
    ["published", t("form_published")],
    ["draft", t("form_draft")],
    ["closed", t("form_closed")],
  ];

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="forms-page">
      <PageHeader
        title={t("forms")}
        subtitle={isStaff ? t("form_subtitle_admin") : t("form_subtitle_student")}
        actions={
          isStaff ? (
            <Button asChild variant="pillPrimary" data-testid="new-form-btn">
              <Link href="/forms/new">
                <Plus className="h-3.5 w-3.5" />
                <span>{t("new_form")}</span>
              </Link>
            </Button>
          ) : undefined
        }
      />

      {isStaff ? (
        <>
          {/* Search & status filter bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("form_search_placeholder")}
                className="rounded-full border-slate-200 bg-white ps-9 shadow-control"
              />
            </div>

            <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <TabsList variant="pill">
                {filters.map(([key, label]) => (
                  <TabsTrigger key={key} value={key}>
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {filteredAdminForms.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={t("no_data")}
              action={
                adminForms.length === 0 ? (
                  <Button asChild variant="pillPrimary">
                    <Link href="/forms/new">
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t("new_form")}</span>
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredAdminForms.map((f) => {
                const st = formStatus(f);
                const summaryParts = [
                  t("university_id"),
                  ...f.fields.slice(0, 2).map((x) => x.label),
                  ...(f.useLocation ? [t("form_location_short")] : []),
                ];
                return (
                  <Card
                    key={f.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:p-5 transition-colors hover:border-slate-200/90"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="text-base font-bold tracking-tight text-slate-900 leading-snug line-clamp-1">
                          {f.title}
                        </h2>
                        <StatusBadge status={st} />
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {summaryParts.join(lang === "ar" ? "، " : ", ")}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500 tabular-nums">
                        <span dir="ltr">{formatDate(f.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          <span dir="ltr" className="tabular-nums">
                            {f.maxResponses != null
                              ? `${f.submissionCount} / ${f.maxResponses}`
                              : f.submissionCount}
                          </span>{" "}
                          {t("responses_count")}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-slate-200 pt-3">
                      <Button asChild variant="pillSecondary" size="sm">
                        <Link href={`/forms/${f.id}`}>{t("form_manage")}</Link>
                      </Button>
                      <Button asChild variant="pillSecondary" size="sm">
                        <Link href={`/forms/${f.id}/responses`}>{t("view_responses")}</Link>
                      </Button>
                      <Button
                        type="button"
                        variant="pillPrimary"
                        size="sm"
                        disabled={st === "closed"}
                        onClick={() => setSharing(f)}
                      >
                        {t("form_share_native")}
                      </Button>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          shape="pill"
                          onClick={() => setDeleting(f)}
                          aria-label={t("delete")}
                          title={t("delete")}
                          className="ms-auto text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </Card>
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
        <div>
          {studentForms.length === 0 ? (
            <EmptyState icon={ClipboardList} title={t("no_data")} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {studentForms.map((f) => {
                const st: FormLifecycleStatus =
                  f.schedule.state === "open"
                    ? "published"
                    : f.schedule.state === "notOpen"
                      ? "scheduled"
                      : "closed";
                const canFill = st === "published" && !f.mySubmitted && !f.isFull;
                const canEdit =
                  st === "published" && f.mySubmitted && f.allowEditResponse && !f.useLocation;
                return (
                  <Card
                    key={f.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:p-5 transition-colors hover:border-slate-200/90"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-bold tracking-tight text-slate-900 leading-snug">
                          {f.title}
                        </h2>
                        <StatusBadge status={st} />
                      </div>
                      {f.description && (
                        <p className="text-xs text-slate-500 line-clamp-2">{f.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {f.mySubmitted && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            <Check className="h-3 w-3" />
                            <span>{t("submitted")}</span>
                          </span>
                        )}
                        {f.isFull && !f.mySubmitted && (
                          <StatusBadge tone="destructive" label={t("form_quota_full_badge")} />
                        )}
                        {f.useLocation && (
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 tabular-nums"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>
                              {f.radius} {t("form_meter_unit")}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-dashed border-slate-200 pt-3">
                      {canFill ? (
                        <Button asChild variant="pillPrimary" className="w-full">
                          <Link href={`/f/${f.id}`}>
                            <ExternalLink className="h-3.5 w-3.5 rtl-flip" />
                            <span>{t("fill_form")}</span>
                          </Link>
                        </Button>
                      ) : canEdit ? (
                        <Button asChild variant="pillSecondary" className="w-full">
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
                          className="w-full text-xs font-semibold text-slate-500"
                        >
                          {f.mySubmitted
                            ? t("submitted")
                            : f.isFull
                              ? t("form_quota_full_badge")
                              : t("form_closed")}
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
