"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Megaphone,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useI18n } from "@/context/I18nContext";
import { CategoryType } from "../_lib/types";
import {
  AnnouncementScopeFilter,
  AnnouncementSortOrder,
  AnnouncementsPageState,
} from "../_lib/useAnnouncementsPage";

const PAGE_SIZE = 10;

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA-u-ca-gregory",
  en: "en-US",
};

/** Strips lightweight markdown syntax so feed excerpts read cleanly without raw asterisks or brackets. */
function toPlainExcerpt(md: string): string {
  return md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^[•\-*]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function AnnouncementsWorkspace({ state }: { state: AnnouncementsPageState }) {
  const { dir } = useI18n();
  const isRtl = dir === "rtl";
  const {
    t,
    lang,
    isStaff,
    filteredRows,
    search,
    setSearch,
    selectedCategory,
    setSelectedCategory,
    tabFilter,
    setTabFilter,
    sortOrder,
    setSortOrder,
    activeFilterCount,
    resetFilters,
    clearAllFilters,
    openNew,
    openEdit,
    openAnnouncement,
    togglePin,
    pinningId,
    setDeleteTarget,
    handleAcknowledge,
    acknowledging,
    markSeen,
    renderCategoryBadge,
  } = state;

  const locale = DATE_LOCALE[lang] ?? "en-US";
  const filterKey = `${search}|${selectedCategory}|${tabFilter}|${sortOrder}`;
  const [pagination, setPagination] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  });

  const currentPage = pagination.key === filterKey ? pagination.page : 1;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filteredRows.length);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const setPage = (updater: number | ((prev: number) => number)) => {
    setPagination((prev) => {
      const base = prev.key === filterKey ? prev.page : 1;
      const next = typeof updater === "function" ? updater(base) : updater;
      return { key: filterKey, page: next };
    });
  };

  const hasAnyFilter = search.trim().length > 0 || activeFilterCount > 0;

  return (
    <div
      className="rounded-card border border-border bg-white shadow-card overflow-hidden"
      data-testid="announcements-workspace"
    >
      {/* Unified Single-Row Toolbar */}
      <div className="flex items-center gap-2.5 sm:gap-3 border-b border-slate-100 p-4 sm:px-5 sm:py-4">
        {/* Search Pill */}
        <div className="relative flex-1 min-w-0 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={
              isStaff ? t("ann_search_placeholder_staff") : t("search_announcements")
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full bg-slate-100/80 border-transparent focus-visible:bg-white focus-visible:border-slate-200 ps-9 pe-9 shadow-none"
            data-testid="announcements-search"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("ann_clear_search")}
              className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* End Controls: Unified FilterPopover + Desktop Sort */}
        <div className="flex items-center gap-2 shrink-0 sm:ms-auto">
          <FilterPopover
            activeCount={activeFilterCount}
            onReset={resetFilters}
            testId="announcements-filter-popover"
          >
            {/* Category Filter */}
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600 block">
                {t("category")}
              </label>
              <Select
                value={selectedCategory}
                onValueChange={(val) => setSelectedCategory(val as CategoryType | "ALL")}
              >
                <SelectTrigger className="w-full" data-testid="ann-filter-category">
                  <SelectValue placeholder={t("all_categories")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("all_categories")}</SelectItem>
                  <SelectItem value="GENERAL">{t("cat_general")}</SelectItem>
                  <SelectItem value="URGENT">{t("cat_urgent")}</SelectItem>
                  <SelectItem value="TRANSPORT">{t("cat_transport")}</SelectItem>
                  <SelectItem value="IMMIGRATION">{t("cat_immigration")}</SelectItem>
                  <SelectItem value="EVENT">{t("cat_event")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Scope Filter */}
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600 block">
                {t("ann_filter_scope")}
              </label>
              <Select
                value={tabFilter}
                onValueChange={(val) => setTabFilter(val as AnnouncementScopeFilter)}
              >
                <SelectTrigger className="w-full" data-testid="ann-filter-scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("filter_all")}</SelectItem>
                  <SelectItem value="pinned">{t("pinned")}</SelectItem>
                  <SelectItem value="forms">{t("filter_forms")}</SelectItem>
                  <SelectItem value="urgent">{t("cat_urgent")}</SelectItem>
                  {!isStaff && <SelectItem value="unread">{t("ann_filter_unread")}</SelectItem>}
                </SelectContent>
              </Select>
            </div>

            {/* Mobile-only Sort */}
            <div className="space-y-1.5 sm:hidden pt-1 border-t border-slate-100">
              <label className="type-label font-medium text-slate-600 block">
                {t("sort_by")}
              </label>
              <Select
                value={sortOrder}
                onValueChange={(v) => setSortOrder(v as AnnouncementSortOrder)}
              >
                <SelectTrigger className="w-full" data-testid="ann-mobile-sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">{t("ann_sort_newest")}</SelectItem>
                  <SelectItem value="oldest">{t("ann_sort_oldest")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FilterPopover>

          {/* Desktop Sort Pill (Admin/Staff) */}
          {isStaff && (
            <div className="hidden sm:block">
              <Select
                value={sortOrder}
                onValueChange={(v) => setSortOrder(v as AnnouncementSortOrder)}
              >
                <SelectTrigger
                  className="w-[168px] rounded-full bg-white border-slate-200 shadow-control type-action font-medium"
                  data-testid="ann-sort-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="newest">{t("ann_sort_newest")}</SelectItem>
                  <SelectItem value="oldest">{t("ann_sort_oldest")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Empty State or Editorial Feed */}
      {filteredRows.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Megaphone}
            title={t("ann_empty_title")}
            description={hasAnyFilter ? t("ann_empty_filtered_desc") : t("ann_empty_desc")}
            action={
              hasAnyFilter ? (
                <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                  {t("clear_filters")}
                </Button>
              ) : isStaff ? (
                <Button type="button" variant="pillPrimary" onClick={openNew} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("new_announcement")}</span>
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="divide-y divide-slate-100">
            {pageRows.map((a) => {
              const title = lang === "ar" ? a.title_ar || a.title_en : a.title_en || a.title_ar;
              const rawBody = lang === "ar" ? a.body_ar || a.body_en : a.body_en || a.body_ar;
              const excerpt = toPlainExcerpt(rawBody || "");
              const isUrgent = a.category === "URGENT";
              const isUrgentOrPinned = isUrgent || a.pinned;
              const isUnseen = !isStaff && a.has_seen === false;
              const attachmentCount = a.attachment_file_ids?.length ?? 0;
              const isPinning = pinningId === a.id;
              const isAckBusy = acknowledging === a.id;

              const accentClass = isUrgent
                ? "bg-rose-600"
                : isUnseen || a.pinned
                  ? "bg-primary"
                  : null;

              const formattedDate = new Date(a.created_at).toLocaleDateString(locale, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              const shortMobileDate = new Date(a.created_at).toLocaleDateString(locale, {
                month: "short",
                day: "numeric",
              });

              const fileLabel =
                attachmentCount === 1
                  ? t("doc_file_single")
                  : t("doc_files_count").replace("{count}", String(attachmentCount));

              return (
                <div
                  key={a.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openAnnouncement(a)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openAnnouncement(a);
                    }
                  }}
                  data-testid={`ann-${a.id}`}
                  className={`group relative cursor-pointer px-4 py-4 sm:px-5 sm:py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 ${
                    isUnseen ? "bg-blue-50/35 hover:bg-blue-50/60" : "bg-white hover:bg-slate-50/70"
                  }`}
                >
                  {/* Thin start accent bar for Urgent, Pinned, or Student Unseen */}
                  {accentClass && (
                    <span
                      aria-hidden="true"
                      className={`absolute start-0 top-3 bottom-3 w-[3.5px] rounded-e-full ${accentClass}`}
                    />
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* Row 1: Category, Pinned, Form/Files Chips, Unseen/Seen, Date */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        {renderCategoryBadge(a.category)}

                        {a.pinned && <StatusBadge tone="info" label={t("pinned")} />}

                        {/* Student New / Seen badge */}
                        {isUnseen ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void markSeen(a);
                            }}
                            title={t("ann_mark_seen")}
                            className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 type-badge font-semibold text-white transition-opacity hover:opacity-90"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            <span>{t("new_badge")}</span>
                          </button>
                        ) : !isStaff ? (
                          <span className="hidden sm:inline-flex items-center gap-1 type-meta text-slate-400">
                            <Eye className="h-3 w-3" />
                            <span>{t("ann_seen")}</span>
                          </span>
                        ) : null}

                        {/* Desktop Form & Attachment Chips (Staff) */}
                        {isStaff && a.form_id && (
                          <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 type-badge font-medium text-slate-700 max-w-[240px] truncate">
                            <ClipboardList className="h-3 w-3 text-slate-500 shrink-0" />
                            <span className="truncate">
                              {a.form_status?.title || t("forms")}
                            </span>
                          </span>
                        )}

                        {isStaff && attachmentCount > 0 && (
                          <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 type-badge font-medium text-slate-600 tabular-nums">
                            <FileText className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{fileLabel}</span>
                          </span>
                        )}

                        {/* Date */}
                        <span
                          dir="ltr"
                          className="ms-auto sm:ms-0 type-meta text-slate-400 tabular-nums shrink-0"
                        >
                          <span className="sm:hidden">{shortMobileDate}</span>
                          <span className="hidden sm:inline">{formattedDate}</span>
                        </span>
                      </div>

                      {/* Row 2: Title + Excerpt */}
                      <div className="space-y-1">
                        <div className="flex items-start gap-1.5">
                          {isUrgent && (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                          )}
                          <h2
                            className={`type-body sm:text-[15.5px] leading-snug line-clamp-2 ${
                              isUrgent
                                ? "font-bold text-slate-950"
                                : "font-semibold text-slate-900"
                            }`}
                          >
                            {title}
                          </h2>
                        </div>
                        {excerpt && (
                          <p className="type-meta sm:text-[13.5px] text-slate-500 line-clamp-1 sm:line-clamp-2 leading-relaxed">
                            {excerpt}
                          </p>
                        )}
                      </div>

                      {/* Student Inline Linked Form Bar (matches Student v2.1 design) */}
                      {!isStaff && a.form_id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border-subtle bg-slate-50/80 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ClipboardList className="h-4 w-4 text-primary shrink-0" />
                            <div className="min-w-0">
                              <span className="type-meta font-semibold text-slate-900 block sm:inline truncate">
                                {a.form_status?.title || t("forms")}
                              </span>
                              {(a.form_status?.closes_at || a.form_status?.question_count) && (
                                <span className="type-meta text-slate-500 sm:ms-2 inline-flex items-center gap-1 tabular-nums">
                                  {a.form_status?.closes_at && (
                                    <>
                                      <Clock className="h-3 w-3 shrink-0" />
                                      <span>
                                        {t("closes_at_label")}{" "}
                                        <span dir="ltr">
                                          {new Date(a.form_status.closes_at).toLocaleDateString(
                                            locale,
                                            { month: "short", day: "numeric" },
                                          )}
                                        </span>
                                      </span>
                                    </>
                                  )}
                                  {a.form_status?.question_count ? (
                                    <span>
                                      {a.form_status?.closes_at ? " · " : ""}
                                      {a.form_status.question_count} {t("questions_count_label")}
                                    </span>
                                  ) : null}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="ms-auto shrink-0">
                            {a.form_status?.has_responded ? (
                              <StatusBadge tone="success" label={t("form_completed_badge")} />
                            ) : a.form_status?.is_closed || !a.form_status?.is_active ? (
                              <StatusBadge tone="neutral" label={t("form_closed_badge")} />
                            ) : (
                              <Button asChild size="sm" variant="pillPrimary" className="gap-1.5">
                                <Link href={`/f/${a.form_id}`}>
                                  <span>{t("fill_out_form")}</span>
                                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                                </Link>
                              </Button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Row 3: Calm Footer Metadata */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 type-meta text-slate-400">
                        <span className="hidden sm:inline">
                          {t("ann_posted_by").replace("{author}", a.author_name)}
                        </span>

                        {isStaff && isUrgentOrPinned && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 type-badge font-semibold text-emerald-700 tabular-nums">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>
                              {t("ann_ack_short").replace(
                                "{count}",
                                String(a.acknowledged_count || 0),
                              )}
                            </span>
                          </span>
                        )}

                        {/* Mobile compact extra metadata */}
                        <span className="sm:hidden inline-flex items-center gap-1.5 text-slate-500">
                          {attachmentCount > 0 && <span>{fileLabel}</span>}
                          {attachmentCount > 0 && a.form_id && <span aria-hidden="true">·</span>}
                          {a.form_id && <span>{t("forms")}</span>}
                          {!isStaff && isUrgentOrPinned && a.has_acknowledged && (
                            <span className="text-emerald-700 font-medium">
                              · {t("acknowledged_badge")}
                            </span>
                          )}
                        </span>

                        {/* Student desktop file count inline with author */}
                        {!isStaff && attachmentCount > 0 && (
                          <span className="hidden sm:inline text-slate-400">· {fileLabel}</span>
                        )}
                      </div>
                    </div>

                    {/* Right Side Controls */}
                    <div
                      className="flex items-center gap-1.5 shrink-0 pt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Mobile tap-row chevron */}
                      <button
                        type="button"
                        onClick={() => openAnnouncement(a)}
                        aria-label={t("view")}
                        className="inline-flex sm:hidden h-8 w-6 items-center justify-center text-slate-400"
                      >
                        <ChevronRight className="h-4 w-4 rtl-flip" />
                      </button>

                      {/* Desktop Staff Controls: Pin circle + More menu */}
                      {isStaff && (
                        <div className="hidden sm:flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isPinning}
                            onClick={() => void togglePin(a)}
                            title={a.pinned ? t("unpin") : t("pin")}
                            aria-label={a.pinned ? t("unpin") : t("pin")}
                            data-testid={`pin-ann-${a.id}`}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                              a.pinned
                                ? "border-blue-200 bg-blue-50 text-primary hover:bg-blue-100"
                                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            }`}
                          >
                            {isPinning ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Pin className={`h-3.5 w-3.5 ${a.pinned ? "fill-primary/20" : ""}`} />
                            )}
                          </button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={t("actions")}
                                title={t("actions")}
                                data-testid={`more-ann-${a.id}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-48">
                              <DropdownMenuItem
                                onClick={() => openAnnouncement(a)}
                                className="gap-2 cursor-pointer type-action"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span>{t("view")}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => openEdit(a)}
                                className="gap-2 cursor-pointer type-action"
                                data-testid={`edit-ann-${a.id}`}
                              >
                                <Pencil className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span>{t("edit_announcement")}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => void togglePin(a)}
                                disabled={isPinning}
                                className="gap-2 cursor-pointer type-action"
                              >
                                <Pin className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span>{a.pinned ? t("unpin") : t("pin")}</span>
                              </DropdownMenuItem>
                              {a.form_id && (
                                <DropdownMenuItem asChild className="cursor-pointer">
                                  <Link
                                    href={`/forms/${a.form_id}/responses`}
                                    className="flex items-center gap-2 type-action"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0 rtl-flip" />
                                    <span>{t("view_responses")}</span>
                                  </Link>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setDeleteTarget(a)}
                                className="gap-2 cursor-pointer type-action text-rose-600 focus:text-rose-700 focus:bg-rose-50"
                                data-testid={`delete-ann-${a.id}`}
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                <span>{t("delete")}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}

                      {/* Desktop Student Controls: Acknowledge button / Acknowledged badge */}
                      {!isStaff && isUrgentOrPinned && (
                        <div className="hidden sm:block">
                          {a.has_acknowledged ? (
                            <StatusBadge tone="success" label={t("acknowledged_badge")} />
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="pillSecondary"
                              disabled={isAckBusy}
                              onClick={() => void handleAcknowledge(a.id)}
                              className="gap-1.5 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              data-testid={`ack-ann-${a.id}`}
                            >
                              {isAckBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 text-amber-700" />
                              )}
                              <span>{t("ann_ack_btn_short")}</span>
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:px-5">
            <span className="type-meta text-slate-500 tabular-nums">
              {t("doc_showing_range")
                .replace("{start}", String(startIdx))
                .replace("{end}", String(endIdx))
                .replace("{total}", String(filteredRows.length))}
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label={t("previous")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5 rtl-flip" />
                </button>
                <span
                  dir="ltr"
                  className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-primary px-2.5 type-badge font-semibold text-white tabular-nums"
                >
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label={t("next")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5 rtl-flip" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
