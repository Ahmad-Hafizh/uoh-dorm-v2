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
import { FormStatusBadge } from "./_components/FormPrimitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Check, ClipboardList, ExternalLink, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";

type Filter = "all" | FormLifecycleStatus;

export default function FormsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const isAdmin = !!user && user.role === "admin";

  const [adminForms, setAdminForms] = useState<AdminFormDto[]>([]);
  const [studentForms, setStudentForms] = useState<StudentFormDto[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sharing, setSharing] = useState<AdminFormDto | null>(null);
  const [deleting, setDeleting] = useState<AdminFormDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/forms");
      if (isStaff) setAdminForms(data);
      else setStudentForms(data);
      setLoaded(true);
    } catch (err) {
      if (loaded) {
        toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
      }
    }
  }, [isStaff, loaded]);

  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
      load();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setDeleteBusy(false);
    }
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
    <div className="space-y-6" data-testid="forms-page">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#242427]">{t("forms")}</h1>
      </div>

      {isStaff ? (
        <>
          {/* Full-width pill search bar */}
          <div className="space-y-4">
            <label className="relative block">
              <Search className="h-[18px] w-[18px] text-[#77777f] pointer-events-none absolute start-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("form_search_placeholder")}
                className="w-full min-h-12 rounded-full border-[1.5px] border-transparent bg-white ps-11 pe-4 text-sm text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] placeholder:text-[#77777f]/70 focus:border-[#0864fc] focus:outline-none"
              />
            </label>

            {/* Filter pills + New form pill button */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {filters.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${
                      filter === key
                        ? "bg-[#0864fc] text-white"
                        : "bg-[#efeff0] text-[#77777f] hover:bg-[#e5e5e7]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <Link
                href="/forms/new"
                data-testid="new-form-btn"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#0864fc] px-5 text-sm font-semibold text-white hover:bg-[#0864fc]/90 transition-colors"
              >
                <Plus className="h-4 w-4" />
                {t("new_form")}
              </Link>
            </div>
          </div>

          {filteredAdminForms.length === 0 ? (
            <div className="rounded-[18px] bg-white p-10 text-center text-[#77777f] shadow-[0_1px_3px_rgba(0,0,0,.06)]">
              <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{t("no_data")}</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredAdminForms.map((f) => {
                const st = formStatus(f);
                const summaryParts = [
                  t("university_id"),
                  ...f.fields.slice(0, 2).map((x) => x.label),
                  ...(f.useLocation ? [lang === "ar" ? "الموقع" : "Location"] : []),
                ];
                return (
                  <div
                    key={f.id}
                    className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[16px] font-semibold text-[#242427] leading-snug line-clamp-1">
                          {f.title}
                        </h3>
                        <FormStatusBadge status={st} />
                      </div>
                      <p className="text-xs text-[#77777f] line-clamp-1">
                        {summaryParts.join(lang === "ar" ? "، " : ", ")}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-[#77777f]/80 tabular-nums">
                        <span>{formatDate(f.createdAt)}</span>
                        <span>·</span>
                        <span>
                          {f.maxResponses != null
                            ? `${f.submissionCount} / ${f.maxResponses}`
                            : f.submissionCount}{" "}
                          {t("responses_count")}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-dashed border-[#e5e7eb] pt-3 flex flex-wrap items-center gap-2">
                      <Link
                        href={`/forms/${f.id}`}
                        className="inline-flex min-h-8 items-center justify-center rounded-full border border-[#0864fc] px-3.5 text-[13px] font-medium text-[#0864fc] hover:bg-[#0864fc]/5"
                      >
                        {lang === "ar" ? "إدارة" : "Manage"}
                      </Link>
                      <Link
                        href={`/forms/${f.id}/responses`}
                        className="inline-flex min-h-8 items-center justify-center rounded-full border border-[#0864fc] px-3.5 text-[13px] font-medium text-[#0864fc] hover:bg-[#0864fc]/5"
                      >
                        {t("view_responses")}
                      </Link>
                      <button
                        type="button"
                        disabled={st === "closed"}
                        onClick={() => setSharing(f)}
                        className="inline-flex min-h-8 items-center justify-center rounded-full bg-[#0864fc] px-3.5 text-[13px] font-medium text-white hover:bg-[#0864fc]/90 disabled:bg-[#0864fc]/25 disabled:cursor-not-allowed"
                      >
                        {t("form_share_native")}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleting(f)}
                          title={t("delete")}
                          className="ms-auto h-8 w-8 rounded-full grid place-items-center text-[#77777f] hover:bg-[#fff0f0] hover:text-[#d25561]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {studentForms.length === 0 ? (
            <div className="rounded-[18px] bg-white p-10 text-center text-[#77777f] shadow-[0_1px_3px_rgba(0,0,0,.06)] col-span-full">
              <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{t("no_data")}</p>
            </div>
          ) : (
            studentForms.map((f) => {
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
                <div
                  key={f.id}
                  className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[16px] font-semibold text-[#242427] leading-snug">
                        {f.title}
                      </h3>
                      <FormStatusBadge status={st} />
                    </div>
                    {f.description && (
                      <p className="text-xs text-[#77777f] line-clamp-2">{f.description}</p>
                    )}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      {f.mySubmitted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf2ff] px-2.5 py-0.5 text-[11px] font-medium text-[#003b9e]">
                          <Check className="h-3 w-3" />
                          {t("submitted")}
                        </span>
                      )}
                      {f.isFull && !f.mySubmitted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                          {t("form_quota_full_badge")}
                        </span>
                      )}
                      {f.useLocation && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#77777f]">
                          <MapPin className="h-3 w-3" />
                          {f.radius}m
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-dashed border-[#e5e7eb] pt-3">
                    {canFill ? (
                      <Link
                        href={`/f/${f.id}`}
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#0864fc] px-4 text-[13px] font-semibold text-white hover:bg-[#0864fc]/90"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t("fill_form")}
                      </Link>
                    ) : canEdit ? (
                      <Link
                        href={`/f/${f.id}`}
                        className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full border border-[#0864fc] bg-white px-4 text-[13px] font-semibold text-[#0864fc] hover:bg-[#0864fc]/5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {t("form_edit_response_btn")}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex min-h-9 w-full items-center justify-center rounded-full bg-[#efeff0] px-4 text-[13px] font-medium text-[#77777f] cursor-not-allowed"
                      >
                        {f.mySubmitted
                          ? t("submitted")
                          : f.isFull
                            ? t("form_quota_full_badge")
                            : t("form_closed")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
