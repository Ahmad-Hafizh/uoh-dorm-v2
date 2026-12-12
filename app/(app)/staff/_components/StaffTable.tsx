"use client";

import {
  Ban,
  Check,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { cn } from "@/lib/utils";
import { detectPresetFromScopes } from "@/lib/rbac-shared";
import { PRESET_LABEL_KEYS } from "../_lib/constants";
import { StaffMember, StaffRoleFilter } from "../_lib/types";
import { StaffPageState } from "../_lib/useStaffPage";
import { StaffAvatar } from "./StaffAvatar";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA-u-ca-gregory",
  en: "en-US",
};

function formatAddedDate(value: string, locale: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function ScopeSummaryCell({
  member,
  t,
}: {
  member: StaffMember;
  t: (k: string) => string;
}) {
  if (member.role === "admin") {
    return (
      <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 type-badge font-semibold text-primary">
        {t("staff_full_access_badge")}
      </span>
    );
  }
  const preset = member.staff_preset ?? detectPresetFromScopes(member.staff_scopes);
  const presetLabel = t(PRESET_LABEL_KEYS[preset] ?? "preset_custom");
  const countLabel = t("staff_scopes_count").replace(
    "{count}",
    String(member.staff_scopes.length),
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 type-badge font-semibold text-slate-700">
        {presetLabel}
      </span>
      <span dir="ltr" className="type-meta tabular-nums text-slate-500">
        {countLabel}
      </span>
    </div>
  );
}

export function StaffTable({ state }: { state: StaffPageState }) {
  const {
    t,
    lang,
    dir,
    activeTab,
    setActiveTab,
    rows,
    delegations,
    filteredRows,
    filteredDelegations,
    adminCount,
    staffCount,
    currentUserId,
    search,
    setSearch,
    roleFilter,
    setRoleFilter,
    activeFilterCount,
    hasAnyFilter,
    clearAllFilters,
    openNew,
    openEdit,
    openAssignStudent,
    openEditDelegation,
    toggleBan,
    togglingBanId,
    requestDelete,
    requestRevoke,
  } = state;

  const isRtl = dir === "rtl";
  const locale = DATE_LOCALE[lang] ?? "en-US";

  const roleTabs: { value: StaffRoleFilter; label: string; count: number }[] = [
    { value: "all", label: t("all"), count: rows.length },
    { value: "admin", label: t("staff_filter_admins"), count: adminCount },
    { value: "staff", label: t("staff_filter_staff"), count: staffCount },
  ];

  const footerCountLabel = hasAnyFilter
    ? t("staff_showing_filtered")
        .replace("{shown}", String(filteredRows.length))
        .replace("{total}", String(rows.length))
    : t("staff_showing_range")
        .replace("{start}", String(rows.length > 0 ? 1 : 0))
        .replace("{end}", String(rows.length))
        .replace("{total}", String(rows.length));

  const roleSummaryLabel = t("staff_role_summary")
    .replace("{admins}", String(adminCount))
    .replace("{staff}", String(staffCount));

  return (
    <div className="space-y-4">
      {/* Main Control Center Mode Switcher: Staff & Admins vs Student Assistants */}
      <div
        role="tablist"
        aria-label={t("staff_page_title")}
        className="inline-flex w-full sm:w-auto items-center gap-1 rounded-full bg-slate-100 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "staff"}
          onClick={() => setActiveTab("staff")}
          data-testid="staff-main-tab-staff"
          className={cn(
            "flex-1 sm:flex-initial inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 type-action font-semibold transition-all",
            activeTab === "staff"
              ? "bg-white text-slate-900 shadow-control"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{t("staff_tab_accounts")}</span>
          <span dir="ltr" className="tabular-nums text-slate-400">
            ({rows.length})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "assistants"}
          onClick={() => setActiveTab("assistants")}
          data-testid="staff-main-tab-assistants"
          className={cn(
            "flex-1 sm:flex-initial inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 type-action font-semibold transition-all",
            activeTab === "assistants"
              ? "bg-white text-slate-900 shadow-control"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          <UserCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{t("staff_tab_assistants")}</span>
          <span dir="ltr" className="tabular-nums text-slate-400">
            ({delegations.length})
          </span>
        </button>
      </div>

      {/* ═══════════════ TAB 1: STAFF & ADMINS ═══════════════ */}
      {activeTab === "staff" ? (
        rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t("staff_empty_title")}
            description={t("staff_empty_desc")}
            action={
              <Button type="button" variant="pillPrimary" onClick={openNew} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>{t("add_staff")}</span>
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop Unified Card */}
            <div
              className="hidden md:block rounded-card border border-border bg-white shadow-card overflow-hidden"
              data-testid="staff-desktop-workspace"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={t("staff_search_placeholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-full bg-slate-100/80 border-transparent focus-visible:bg-white focus-visible:border-slate-200 ps-9 pe-9 shadow-none"
                    data-testid="staff-search-desktop"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label={t("staff_clear_search")}
                      className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div
                  role="group"
                  aria-label={t("staff_filter_role_label")}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-slate-100 p-1"
                  data-testid="staff-role-tabs"
                >
                  {roleTabs.map((tab) => {
                    const active = roleFilter === tab.value;
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        onClick={() => setRoleFilter(tab.value)}
                        aria-pressed={active}
                        data-testid={`staff-role-tab-${tab.value}`}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 type-action font-semibold transition-all",
                          active
                            ? "bg-white text-slate-900 shadow-control"
                            : "text-slate-600 hover:text-slate-900",
                        )}
                      >
                        <span>{tab.label}</span>
                        <span
                          dir="ltr"
                          className={cn(
                            "tabular-nums",
                            active ? "text-slate-500" : "text-slate-400",
                          )}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredRows.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Search}
                    title={t("staff_no_matches_title")}
                    description={t("staff_no_matches_desc")}
                    action={
                      <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                        {t("clear_filters")}
                      </Button>
                    }
                  />
                </div>
              ) : (
                <Table className="min-w-[780px]">
                  <TableHeader>
                    <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                      <TableHead className="ps-5 type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("staff_col_member")}
                      </TableHead>
                      <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("email")}
                      </TableHead>
                      <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("role")}
                      </TableHead>
                      <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("staff_col_scopes")}
                      </TableHead>
                      <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("staff_col_added")}
                      </TableHead>
                      <TableHead className="pe-5 text-end type-label font-semibold uppercase tracking-wide text-slate-500">
                        {t("actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.map((r) => {
                      const isSelf = Boolean(currentUserId && r.id === currentUserId);
                      const moreLabel = t("staff_more_actions").replace("{name}", r.name);
                      const createdDate = formatAddedDate(r.created_at, locale);
                      const isToggling = togglingBanId === r.id;

                      return (
                        <TableRow
                          key={r.id}
                          className={cn(
                            "transition-colors hover:bg-slate-50/70",
                            r.banned && "bg-rose-50/30",
                          )}
                          data-testid={`staff-row-${r.id}`}
                        >
                          <TableCell className="ps-5 py-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <StaffAvatar name={r.name} role={r.role} />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate type-body font-semibold text-slate-900">
                                    {r.name}
                                  </span>
                                  {r.banned && (
                                    <StatusBadge
                                      tone="destructive"
                                      label={t("staff_status_suspended")}
                                      dot
                                    />
                                  )}
                                </div>
                                {r.staff_title && (
                                  <div className="truncate type-meta text-slate-500">
                                    {r.staff_title}
                                  </div>
                                )}
                                {isSelf && (
                                  <span className="mt-0.5 inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                                    {t("staff_current_account")}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-3.5">
                            <span
                              dir="ltr"
                              className="inline-block type-body tabular-nums text-slate-600"
                            >
                              {r.email}
                            </span>
                          </TableCell>
                          <TableCell className="py-3.5">
                            <StatusBadge status={r.role} dot />
                          </TableCell>
                          <TableCell className="py-3.5">
                            <ScopeSummaryCell member={r} t={t} />
                          </TableCell>
                          <TableCell className="py-3.5">
                            <span className="type-body tabular-nums text-slate-500">
                              {createdDate}
                            </span>
                          </TableCell>
                          <TableCell className="pe-5 py-3.5 text-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  aria-label={moreLabel}
                                  title={moreLabel}
                                  className="h-9 w-9 rounded-full border-slate-200 bg-white text-slate-600 shadow-control hover:bg-slate-50 hover:text-slate-900"
                                  data-testid={`staff-actions-${r.id}`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-52">
                                <DropdownMenuItem
                                  onClick={() => openEdit(r)}
                                  className="gap-2 cursor-pointer font-medium text-slate-700"
                                  data-testid={`edit-staff-${r.id}`}
                                >
                                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                                  <span>{t("staff_edit_scopes_account")}</span>
                                </DropdownMenuItem>
                                {!isSelf && (
                                  <>
                                    <DropdownMenuItem
                                      disabled={isToggling}
                                      onClick={() => void toggleBan(r)}
                                      className="gap-2 cursor-pointer font-medium text-amber-700 focus:bg-amber-50 focus:text-amber-800"
                                      data-testid={`toggle-ban-staff-${r.id}`}
                                    >
                                      {r.banned ? (
                                        <>
                                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                          <span>{t("staff_reactivate_account")}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Ban className="h-3.5 w-3.5" />
                                          <span>{t("staff_suspend_account")}</span>
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() => requestDelete(r)}
                                      className="gap-2 cursor-pointer font-medium text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                                      data-testid={`delete-staff-${r.id}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>{t("staff_delete_account")}</span>
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 type-meta text-slate-500">
                <span className="tabular-nums">{footerCountLabel}</span>
                <span className="tabular-nums">{roleSummaryLabel}</span>
              </div>
            </div>

            {/* Mobile Stacked Cards (< md) */}
            <div className="space-y-3 md:hidden" data-testid="staff-mobile-workspace">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={t("staff_search_placeholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-full bg-white border-slate-200 ps-9 pe-9 shadow-control"
                    data-testid="staff-search-mobile"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label={t("staff_clear_search")}
                      className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <FilterPopover
                  activeCount={activeFilterCount}
                  onReset={() => setRoleFilter("all")}
                  testId="staff-mobile-filter"
                >
                  <div className="space-y-1.5">
                    <div className="type-label font-semibold text-slate-700">
                      {t("staff_filter_role_label")}
                    </div>
                    <div className="space-y-1">
                      {roleTabs.map((tab) => {
                        const active = roleFilter === tab.value;
                        return (
                          <button
                            key={tab.value}
                            type="button"
                            onClick={() => setRoleFilter(tab.value)}
                            aria-pressed={active}
                            className={cn(
                              "flex w-full items-center justify-between rounded-xl px-3 py-2.5 type-action font-medium transition-colors",
                              active
                                ? "bg-blue-50 text-primary font-semibold"
                                : "text-slate-700 hover:bg-slate-50",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <span>{tab.label}</span>
                              <span
                                dir="ltr"
                                className={cn(
                                  "tabular-nums type-meta",
                                  active ? "text-primary/80" : "text-slate-400",
                                )}
                              >
                                {tab.count}
                              </span>
                            </span>
                            {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </FilterPopover>
              </div>

              {filteredRows.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title={t("staff_no_matches_title")}
                  description={t("staff_no_matches_desc")}
                  action={
                    <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                      {t("clear_filters")}
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filteredRows.map((r) => {
                    const isSelf = Boolean(currentUserId && r.id === currentUserId);
                    const createdDate = formatAddedDate(r.created_at, locale);

                    return (
                      <div
                        key={r.id}
                        className="rounded-card border border-border bg-white p-4 shadow-card space-y-3"
                        data-testid={`staff-card-${r.id}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <StaffAvatar name={r.name} role={r.role} size="lg" />
                            <div className="min-w-0">
                              <div className="truncate type-body font-semibold text-slate-900">
                                {r.name}
                              </div>
                              {r.staff_title && (
                                <div className="truncate type-meta text-slate-500">
                                  {r.staff_title}
                                </div>
                              )}
                              <span
                                dir="ltr"
                                className="block truncate type-meta tabular-nums text-slate-500"
                              >
                                {r.email}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <StatusBadge status={r.role} dot />
                            {r.banned && (
                              <StatusBadge
                                tone="destructive"
                                label={t("staff_status_suspended")}
                                dot
                              />
                            )}
                          </div>
                        </div>

                        <ScopeSummaryCell member={r} t={t} />

                        <div className="flex flex-wrap items-center gap-2">
                          {isSelf && (
                            <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 type-badge font-semibold text-primary">
                              {t("staff_current_account")}
                            </span>
                          )}
                          <span className="type-meta tabular-nums text-slate-500">
                            {t("staff_added_on").replace("{date}", createdDate)}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => openEdit(r)}
                            className="w-full gap-2 font-semibold text-slate-700"
                            data-testid={`edit-staff-mobile-${r.id}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{t("staff_edit_scopes_account")}</span>
                          </Button>
                          {!isSelf && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={togglingBanId === r.id}
                              onClick={() => void toggleBan(r)}
                              className="w-full gap-2 font-semibold text-amber-700"
                            >
                              {r.banned ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>{t("staff_reactivate_account")}</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="h-3.5 w-3.5" />
                                  <span>{t("staff_suspend_account")}</span>
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-1 text-center type-meta tabular-nums text-slate-500">
                    {roleSummaryLabel}
                  </div>
                </div>
              )}
            </div>
          </>
        )
      ) : delegations.length === 0 ? (
        /* ═══════════════ TAB 2: STUDENT ASSISTANTS ═══════════════ */
        <EmptyState
          icon={UserCheck}
          title={t("staff_assistants_empty_title")}
          description={t("staff_assistants_empty_desc")}
          action={
            <Button
              type="button"
              variant="pillPrimary"
              onClick={openAssignStudent}
              className="gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{t("staff_assign_assistant_btn")}</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Student Assistants Workspace */}
          <div
            className="hidden md:block rounded-card border border-border bg-white shadow-card overflow-hidden"
            data-testid="assistants-desktop-workspace"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder={t("staff_assistants_search_placeholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-full bg-slate-100/80 border-transparent focus-visible:bg-white focus-visible:border-slate-200 ps-9 pe-9 shadow-none"
                  data-testid="assistants-search-desktop"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label={t("staff_clear_search")}
                    className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <span className="type-meta tabular-nums text-slate-500">
                {t("staff_assistants_count_label").replace(
                  "{count}",
                  String(delegations.length),
                )}
              </span>
            </div>

            {filteredDelegations.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Search}
                  title={t("staff_no_matches_title")}
                  description={t("staff_no_matches_desc")}
                  action={
                    <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                      {t("clear_filters")}
                    </Button>
                  }
                />
              </div>
            ) : (
              <Table className="min-w-[740px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                    <TableHead className="ps-5 type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("student")}
                    </TableHead>
                    <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("university_id")}
                    </TableHead>
                    <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("room")}
                    </TableHead>
                    <TableHead className="type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("staff_col_scopes")}
                    </TableHead>
                    <TableHead className="pe-5 text-end type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDelegations.map((r) => {
                    const displayName =
                      lang === "ar" && r.arabic_name ? r.arabic_name : r.name;
                    return (
                      <TableRow
                        key={r.id}
                        className="transition-colors hover:bg-slate-50/70"
                        data-testid={`assistant-row-${r.id}`}
                      >
                        <TableCell className="ps-5 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <StaffAvatar name={displayName} role="student" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate type-body font-semibold text-slate-900">
                                  {displayName}
                                </span>
                                {r.banned && (
                                  <StatusBadge
                                    tone="destructive"
                                    label={t("staff_status_suspended")}
                                    dot
                                  />
                                )}
                              </div>
                              {r.staff_title && (
                                <div className="truncate type-meta text-slate-500">
                                  {r.staff_title}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5">
                          <span dir="ltr" className="font-mono type-body tabular-nums text-slate-700">
                            {r.university_id || "—"}
                          </span>
                        </TableCell>
                        <TableCell className="py-3.5">
                          <span dir="ltr" className="type-body tabular-nums text-slate-600">
                            {r.room_number || "—"}
                          </span>
                        </TableCell>
                        <TableCell className="py-3.5">
                          <ScopeSummaryCell member={r} t={t} />
                        </TableCell>
                        <TableCell className="pe-5 py-3.5 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="pillSecondary"
                              size="sm"
                              onClick={() => openEditDelegation(r)}
                              data-testid={`edit-assistant-${r.id}`}
                            >
                              {t("staff_edit_scopes_btn")}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => requestRevoke(r)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              data-testid={`revoke-assistant-${r.id}`}
                            >
                              {t("staff_revoke_access_btn")}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Mobile Student Assistants Cards */}
          <div className="space-y-3 md:hidden" data-testid="assistants-mobile-workspace">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder={t("staff_assistants_search_placeholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full bg-white border-slate-200 ps-9 pe-9 shadow-control"
                data-testid="assistants-search-mobile"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={t("staff_clear_search")}
                  className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {filteredDelegations.length === 0 ? (
              <EmptyState
                icon={Search}
                title={t("staff_no_matches_title")}
                description={t("staff_no_matches_desc")}
                action={
                  <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                    {t("clear_filters")}
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredDelegations.map((r) => {
                  const displayName =
                    lang === "ar" && r.arabic_name ? r.arabic_name : r.name;
                  return (
                    <div
                      key={r.id}
                      className="rounded-card border border-border bg-white p-4 shadow-card space-y-3"
                      data-testid={`assistant-card-${r.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <StaffAvatar name={displayName} role="student" size="lg" />
                          <div className="min-w-0">
                            <div className="truncate type-body font-semibold text-slate-900">
                              {displayName}
                            </div>
                            {r.staff_title && (
                              <div className="truncate type-meta text-slate-500">
                                {r.staff_title}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 type-meta text-slate-500">
                              {r.university_id && (
                                <span dir="ltr" className="font-mono tabular-nums">
                                  {r.university_id}
                                </span>
                              )}
                              {r.room_number && (
                                <span>
                                  · {t("room")} {r.room_number}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 type-badge font-semibold text-teal-800">
                          {t("staff_assistant_badge")}
                        </span>
                      </div>

                      <ScopeSummaryCell member={r} t={t} />

                      <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openEditDelegation(r)}
                          className="w-full gap-2 font-semibold text-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>{t("staff_edit_scopes_btn")}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => requestRevoke(r)}
                          className="w-full gap-2 border-rose-200 font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          <span>{t("staff_revoke_access_btn")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
