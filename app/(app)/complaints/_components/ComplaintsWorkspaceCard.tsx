"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  MessageSquare,
  MessageSquareWarning,
  Search,
  UserCheck,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Complaint, ComplaintPriority, ComplaintStatus } from "../_lib/types";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

const PAGE_SIZE = 10;

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

const PRIORITY_BADGE_CLASSES: Record<ComplaintPriority, string> = {
  URGENT: "bg-rose-50 text-rose-600",
  HIGH: "bg-amber-50 text-amber-700",
  MEDIUM: "bg-blue-50 text-primary",
  LOW: "bg-slate-100 text-slate-600",
};

const STATUS_BADGE_CLASSES: Record<ComplaintStatus, string> = {
  PENDING: "bg-blue-50 text-primary",
  ASSIGNED: "bg-sky-50 text-sky-700",
  IN_PROGRESS: "bg-amber-50 text-amber-700",
  RESOLVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-600",
};

function getPriorityLabelKey(priority: ComplaintPriority): string {
  switch (priority) {
    case "URGENT":
      return "priority_urgent";
    case "HIGH":
      return "priority_high";
    case "MEDIUM":
      return "priority_medium";
    case "LOW":
      return "priority_low";
  }
}

function getStatusLabelKey(status: ComplaintStatus): string {
  switch (status) {
    case "PENDING":
      return "status_pending";
    case "ASSIGNED":
      return "status_assigned";
    case "IN_PROGRESS":
      return "status_in_progress";
    case "RESOLVED":
      return "status_resolved";
    case "REJECTED":
      return "status_rejected";
  }
}

export function ComplaintsWorkspaceCard({ state }: { state: ComplaintsPageState }) {
  const {
    t,
    lang,
    user,
    isStaff,
    canManageComplaints,
    isAdmin,
    filteredRows,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    categoryFilter,
    setCategoryFilter,
    kpiFilter,
    resetFilters,
    categories,
    viewMode,
    setViewMode,
    openTicketDetail,
  } = state;

  const activeFilterCount =
    (statusFilter !== "ALL" ? 1 : 0) +
    (priorityFilter !== "ALL" ? 1 : 0) +
    (categoryFilter !== "ALL" ? 1 : 0) +
    (kpiFilter !== "NONE" ? 1 : 0);

  const [page, setPage] = useState(1);
  const locale = DATE_LOCALE[lang] ?? "en-US";

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      month: "2-digit",
      day: "2-digit",
    });

  const getRoomDisplay = (r: Complaint) =>
    r.location_details?.trim() || r.student_room?.trim() || "—";

  const renderActionButton = (r: Complaint) => {
    const isOpen = r.status !== "RESOLVED" && r.status !== "REJECTED";
    const isSelfRow = Boolean(!isAdmin && user && r.student_id === user.id);
    const canMutateRow = isStaff && canManageComplaints && !isSelfRow;
    const needsAssign = canMutateRow && isOpen && !r.assigned_to_id;

    if (needsAssign) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void openTicketDetail(r);
          }}
          data-testid={`complaint-assign-${r.id}`}
          className="inline-flex h-9 sm:h-8 items-center rounded-full border border-blue-200 bg-blue-50 px-3.5 type-action font-semibold text-primary transition-colors hover:bg-blue-100"
        >
          {t("complaints_assign")}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void openTicketDetail(r);
        }}
        data-testid={`complaint-action-${r.id}`}
        className="inline-flex h-9 sm:h-8 items-center rounded-full border border-slate-200 bg-white px-3.5 type-action font-semibold text-slate-700 transition-colors hover:bg-slate-50"
      >
        {canMutateRow ? t("update") : t("view")}
      </button>
    );
  };

  const rangeStart = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredRows.length);

  return (
    <section
      className="rounded-card border border-border bg-white p-4 sm:p-6 shadow-card"
      data-testid="complaints-workspace-card"
    >
      {/* Single Integrated Toolbar: Search + Unified Filter Dropdown (+ Table/Kanban switcher) */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full items-center gap-2 sm:flex-1 sm:max-w-[28rem]">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("complaints_search_placeholder")}
              data-testid="search-complaints-input"
              className="h-10 sm:h-9 w-full rounded-full bg-slate-100/90 ps-8.5 pe-3.5 type-control sm:type-meta text-slate-800 placeholder:text-slate-500 focus:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          {/* Mobile inline Filter button (keeps Search + Filter on 1 clean row on mobile) */}
          <div className="sm:hidden">
            <FilterPopover
              activeCount={activeFilterCount}
              onReset={() => {
                resetFilters();
                setPage(1);
              }}
              testId="complaints-filter-btn-mobile"
            >
              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">{t("status")}</Label>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder={t("all_statuses")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
                    <SelectItem value="PENDING">{t("status_pending")}</SelectItem>
                    <SelectItem value="ASSIGNED">{t("status_assigned")}</SelectItem>
                    <SelectItem value="IN_PROGRESS">{t("status_in_progress")}</SelectItem>
                    <SelectItem value="RESOLVED">{t("status_resolved")}</SelectItem>
                    <SelectItem value="REJECTED">{t("status_rejected")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">{t("priority")}</Label>
                <Select
                  value={priorityFilter}
                  onValueChange={(v) => {
                    setPriorityFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder={t("all_priorities")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_priorities")}</SelectItem>
                    <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
                    <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
                    <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
                    <SelectItem value="LOW">{t("priority_low")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">
                  {t("complaint_category")}
                </Label>
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => {
                    setCategoryFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder={t("all_categories")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_categories")}</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FilterPopover>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:justify-end">
          {/* Desktop unified Filter button + dropdown */}
          <div className="hidden sm:block">
            <FilterPopover
              activeCount={activeFilterCount}
              onReset={() => {
                resetFilters();
                setPage(1);
              }}
              testId="complaints-filter-btn"
            >
              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">{t("status")}</Label>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white" data-testid="complaints-status-select">
                    <SelectValue placeholder={t("all_statuses")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_statuses")}</SelectItem>
                    <SelectItem value="PENDING">{t("status_pending")}</SelectItem>
                    <SelectItem value="ASSIGNED">{t("status_assigned")}</SelectItem>
                    <SelectItem value="IN_PROGRESS">{t("status_in_progress")}</SelectItem>
                    <SelectItem value="RESOLVED">{t("status_resolved")}</SelectItem>
                    <SelectItem value="REJECTED">{t("status_rejected")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">{t("priority")}</Label>
                <Select
                  value={priorityFilter}
                  onValueChange={(v) => {
                    setPriorityFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white" data-testid="complaints-priority-select">
                    <SelectValue placeholder={t("all_priorities")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_priorities")}</SelectItem>
                    <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
                    <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
                    <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
                    <SelectItem value="LOW">{t("priority_low")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="type-label font-semibold text-slate-600">
                  {t("complaint_category")}
                </Label>
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => {
                    setCategoryFilter(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="bg-white" data-testid="complaints-category-select">
                    <SelectValue placeholder={t("all_categories")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="ALL">{t("all_categories")}</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FilterPopover>
          </div>

          {/* Table | Kanban Segmented Pill Switcher (Staff/Admin Only) */}
          {isStaff && (
            <div
              role="tablist"
              aria-label={t("complaints")}
              className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center gap-1 rounded-full bg-slate-100 p-[0.1875rem]"
              data-testid="complaints-view-switcher"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "table"}
                onClick={() => setViewMode("table")}
                data-testid="complaints-view-table-btn"
                className={`inline-flex flex-1 sm:flex-initial h-full items-center justify-center gap-1.5 rounded-full px-3 type-action transition-all ${
                  viewMode === "table"
                    ? "bg-white font-semibold text-slate-900 shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                <List className="h-3.5 w-3.5 shrink-0" />
                <span>{t("complaints_view_table")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "kanban"}
                onClick={() => setViewMode("kanban")}
                data-testid="complaints-view-kanban-btn"
                className={`inline-flex flex-1 sm:flex-initial h-full items-center justify-center gap-1.5 rounded-full px-3 type-action transition-all ${
                  viewMode === "kanban"
                    ? "bg-white font-semibold text-slate-900 shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span>{t("complaints_view_kanban")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-4">
        {filteredRows.length === 0 ? (
          <EmptyState icon={MessageSquareWarning} title={t("no_tickets_found")} />
        ) : isStaff && viewMode === "kanban" ? (
          /* Kanban Board View */
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {(["PENDING", "ASSIGNED", "IN_PROGRESS", "RESOLVED"] as ComplaintStatus[]).map(
              (colStatus) => {
                const colTickets = filteredRows.filter((r) => r.status === colStatus);
                return (
                  <div
                    key={colStatus}
                    className="space-y-3 rounded-2xl border border-border bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[colStatus]}`}
                      >
                        {t(getStatusLabelKey(colStatus))}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-500 tabular-nums"
                      >
                        {colTickets.length}
                      </span>
                    </div>

                    <div className="max-h-[70vh] space-y-2.5 overflow-y-auto pe-1">
                      {colTickets.map((ticket) => (
                        <div
                          key={ticket.id}
                          onClick={() => void openTicketDetail(ticket)}
                          data-testid={`kanban-card-${ticket.id}`}
                          className="cursor-pointer rounded-2xl border border-border bg-white p-3.5 shadow-control transition-all hover:border-slate-300"
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span
                              dir="ltr"
                              className="text-xs font-bold text-primary tabular-nums"
                            >
                              {ticket.ticket_number}
                            </span>
                            <span
                              className={`inline-flex h-5 items-center gap-1.5 rounded-md px-2 text-[0.6875rem] font-semibold ${PRIORITY_BADGE_CLASSES[ticket.priority]}`}
                            >
                              {ticket.priority === "URGENT" && (
                                <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                              )}
                              <span>{t(getPriorityLabelKey(ticket.priority))}</span>
                            </span>
                          </div>

                          <h4 className="line-clamp-1 text-sm font-semibold text-slate-900">
                            {ticket.title}
                          </h4>

                          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                            <span>{getRoomDisplay(ticket)}</span>
                            {ticket.category_name && (
                              <>
                                <span>·</span>
                                <span className="truncate">{ticket.category_name}</span>
                              </>
                            )}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500">
                            <span className="max-w-[9.5rem] truncate font-medium text-slate-700">
                              {ticket.student_name}
                            </span>
                            <div className="flex items-center gap-2">
                              {(ticket.messages_count || 0) > 0 && (
                                <span
                                  dir="ltr"
                                  className="inline-flex items-center gap-1 text-primary tabular-nums"
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  {ticket.messages_count}
                                </span>
                              )}
                              <span dir="ltr" className="text-[0.6875rem] text-slate-400 tabular-nums">
                                {formatShortDate(ticket.created_at)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}

                      {colTickets.length === 0 && (
                        <EmptyState compact title={t("complaints_no_tickets_column")} />
                      )}
                    </div>
                  </div>
                );
              },
            )}
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards (< md) */}
            <div className="space-y-3 md:hidden">
              {pageRows.map((r) => (
                <div
                  key={`m-ticket-${r.id}`}
                  onClick={() => void openTicketDetail(r)}
                  data-testid={`complaint-card-${r.id}`}
                  className="cursor-pointer space-y-2.5 rounded-2xl border border-border bg-[#FAFBFD] p-4 transition-colors hover:border-slate-300/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span dir="ltr" className="type-meta font-bold text-primary tabular-nums">
                      {r.ticket_number}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 type-badge font-semibold ${PRIORITY_BADGE_CLASSES[r.priority]}`}
                      >
                        {r.priority === "URGENT" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                        )}
                        <span>{t(getPriorityLabelKey(r.priority))}</span>
                      </span>
                      <span
                        className={`inline-flex h-6 items-center rounded-md px-2 type-badge font-semibold ${STATUS_BADGE_CLASSES[r.status]}`}
                      >
                        {t(getStatusLabelKey(r.status))}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="type-body font-semibold text-slate-900">{r.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 type-meta text-slate-500">
                      <span className="font-medium text-slate-600 tabular-nums">
                        {t("room")}: {getRoomDisplay(r)}
                      </span>
                      {r.category_name && (
                        <>
                          <span>·</span>
                          <span>{r.category_name}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {isStaff && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 type-meta text-slate-600">
                      <span className="font-semibold text-slate-800">{r.student_name}</span>
                      <span className="inline-flex items-center gap-1">
                        {r.assigned_to_name ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5 text-slate-500" />
                            <span className="font-medium text-slate-700">
                              {r.assigned_to_name}
                            </span>
                          </>
                        ) : (
                          <span className="italic text-slate-400">{t("unassigned")}</span>
                        )}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <span dir="ltr" className="type-meta text-slate-500 tabular-nums">
                      {formatShortDate(r.created_at)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void openTicketDetail(r, "chat");
                        }}
                        data-testid={`complaint-chat-${r.id}`}
                        className="inline-flex h-9 sm:h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 type-action font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                        <span>{t("complaints_chat")}</span>
                        {(r.messages_count || 0) > 0 && (
                          <span
                            dir="ltr"
                            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-50 px-1.5 type-badge font-bold text-primary tabular-nums"
                          >
                            {r.messages_count}
                          </span>
                        )}
                      </button>
                      {renderActionButton(r)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet 10-Column Table (>= md) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[62rem] text-xs">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="rounded-s-xl px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                      {t("ticket_number")}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">
                      {t("complaints_col_issue")}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                      {t("room")}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">
                      {t("complaint_category")}
                    </th>
                    {isStaff && (
                      <th className="px-4 py-2.5 text-start font-semibold">{t("student")}</th>
                    )}
                    <th className="px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                      {t("priority")}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                      {t("status")}
                    </th>
                    {isStaff && (
                      <th className="px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                        {t("complaints_col_assigned")}
                      </th>
                    )}
                    <th className="px-4 py-2.5 text-start font-semibold whitespace-nowrap">
                      {t("complaints_date_col")}
                    </th>
                    <th className="rounded-e-xl px-4 py-2.5 text-end font-semibold whitespace-nowrap">
                      {t("complaints_action_col")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => void openTicketDetail(r)}
                      data-testid={`complaint-row-${r.id}`}
                      className="cursor-pointer transition-colors hover:bg-slate-50/70"
                    >
                      {/* Col 1: Ticket # */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="inline-block text-xs font-bold text-primary tabular-nums"
                        >
                          {r.ticket_number}
                        </span>
                      </td>

                      {/* Col 2: Issue */}
                      <td className="px-4 py-3.5">
                        <span className="block max-w-[13rem] truncate text-[0.875rem] font-semibold text-slate-900">
                          {r.title}
                        </span>
                      </td>

                      {/* Col 3: Room (separated column) */}
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
                        {getRoomDisplay(r)}
                      </td>

                      {/* Col 4: Category */}
                      <td className="px-4 py-3.5">
                        <span className="block max-w-[11rem] truncate text-xs font-medium text-slate-600">
                          {r.category_name || "—"}
                        </span>
                      </td>

                      {/* Col 5: Student */}
                      {isStaff && (
                        <td className="px-4 py-3.5">
                          <span className="block max-w-[10.5rem] truncate text-[0.8125rem] font-semibold text-slate-900">
                            {r.student_name}
                          </span>
                        </td>
                      )}

                      {/* Col 6: Priority */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${PRIORITY_BADGE_CLASSES[r.priority]}`}
                        >
                          {r.priority === "URGENT" && (
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                          )}
                          <span>{t(getPriorityLabelKey(r.priority))}</span>
                        </span>
                      </td>

                      {/* Col 7: Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[r.status]}`}
                        >
                          {t(getStatusLabelKey(r.status))}
                        </span>
                      </td>

                      {/* Col 8: Assigned */}
                      {isStaff && (
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {r.assigned_to_name ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                              <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                              <span className="max-w-[7rem] truncate">{r.assigned_to_name}</span>
                            </span>
                          ) : (
                            <span className="text-xs italic text-slate-400">
                              {t("unassigned")}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Col 9: Date (separated column) */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span dir="ltr" className="inline-block text-xs text-slate-500 tabular-nums">
                          {formatShortDate(r.created_at)}
                        </span>
                      </td>

                      {/* Col 10: Action */}
                      <td className="px-4 py-3.5 text-end whitespace-nowrap">
                        {renderActionButton(r)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Footer Row: Count + Pagination (table mode) */}
      {filteredRows.length > 0 && !(isStaff && viewMode === "kanban") && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="type-meta text-slate-500 tabular-nums">
            {t("complaints_showing_range")
              .replace("{start}", String(rangeStart))
              .replace("{end}", String(rangeEnd))
              .replace("{total}", String(filteredRows.length))}
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label={t("complaints_prev_page")}
                className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5 rtl-flip" />
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .slice(Math.max(0, safePage - 3), Math.min(totalPages, safePage + 2))
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                      p === safePage
                        ? "bg-primary text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label={t("complaints_next_page")}
                className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5 rtl-flip" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
