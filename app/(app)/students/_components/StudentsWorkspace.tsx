"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
import { getCountryLabel } from "@/constants/countries";
import {
  getExpiryInfo,
  getExpiryTooltipText,
  getStudentDisplayName,
  resolveStudentResidencyType,
} from "../_lib/expiry";
import { ResidenceStatus, SortField, SortOrder } from "../_lib/types";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentWhatsAppMenu } from "./StudentWhatsAppMenu";

const PAGE_SIZE = 15;

function DesktopSortButton({
  label,
  field,
  current,
  order,
  onSort,
}: {
  label: string;
  field: SortField;
  current: SortField;
  order: SortOrder;
  onSort: (field: SortField) => void;
}) {
  const isSorted = current === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="group inline-flex items-center gap-1 type-label font-semibold uppercase tracking-wide text-slate-500 transition-colors hover:text-slate-900"
    >
      <span>{label}</span>
      {isSorted ? (
        order === "asc" ? (
          <ArrowUp className="h-3 w-3 text-primary shrink-0" />
        ) : (
          <ArrowDown className="h-3 w-3 text-primary shrink-0" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-30 transition-opacity group-hover:opacity-70 shrink-0" />
      )}
    </button>
  );
}

export function StudentsWorkspace({ state }: { state: StudentsPageState }) {
  const { dir } = useI18n();
  const isRtl = dir === "rtl";
  const {
    t,
    lang,
    sorted,
    counts,
    search,
    setSearch,
    tab,
    setTab,
    residenceFilter,
    setResidenceFilter,
    programFilter,
    setProgramFilter,
    nationalityFilter,
    setNationalityFilter,
    programs,
    distinctNationalities,
    activeFilterCount,
    clearAllFilters,
    resetPopoverFilters,
    sortField,
    sortOrder,
    setSortField,
    setSortOrder,
    toggleSort,
    isAdmin,
    canManageStudents,
    canExportStudents,
    canReadSensitive,
    currentUserId,
    canDelete,
    selectedIds,
    allVisibleSelected,
    someVisibleSelected,
    toggleSelectRow,
    toggleSelectAllVisible,
    setQuickViewStudentId,
    openNew,
    openEdit,
    openResidenceModal,
    updateAcademicStatus,
    openResetPassword,
    del,
    handleCopySinglePhone,
  } = state;

  const filterKey = `${search}|${tab}|${residenceFilter}|${programFilter}|${nationalityFilter}|${sortField}|${sortOrder}`;
  const [pagination, setPagination] = useState<{ key: string; page: number }>({
    key: filterKey,
    page: 1,
  });

  const currentPage = pagination.key === filterKey ? pagination.page : 1;
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = sorted.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, sorted.length);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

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
      data-testid="students-workspace"
    >
      {/* Unified Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 border-b border-slate-100 p-4 sm:px-5 sm:py-4">
        {/* Search Pill */}
        <div className="relative flex-1 min-w-0 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={t("students_search_placeholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full bg-slate-100/80 border-transparent focus-visible:bg-white focus-visible:border-slate-200 ps-9 shadow-none"
            data-testid="student-search"
          />
        </div>

        {/* End Controls: FilterPopover + Desktop Sort */}
        <div className="flex items-center gap-2 shrink-0 sm:ms-auto">
          <FilterPopover
            activeCount={activeFilterCount}
            onReset={resetPopoverFilters}
            testId="students-filter-popover"
          >
            {/* Status Filter */}
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600 block">
                {t("students_filter_status")}
              </label>
              <Select value={tab} onValueChange={setTab}>
                <SelectTrigger className="w-full" data-testid="filter-status-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t("all")} ({counts.all})
                  </SelectItem>
                  <SelectItem value="active">
                    {t("active_students")} ({counts.active})
                  </SelectItem>
                  <SelectItem value="on_leave">
                    {t("on_leave_students")} ({counts.on_leave})
                  </SelectItem>
                  <SelectItem value="expiring_soon">
                    {t("expiring_soon")} ({counts.expiring_soon})
                  </SelectItem>
                  <SelectItem value="missing_any">
                    {t("students_missing_scans")} ({counts.missing_any})
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Residence Filter */}
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600 block">
                {t("students_filter_residence")}
              </label>
              <Select
                value={residenceFilter}
                onValueChange={(v) => setResidenceFilter(v as "all" | ResidenceStatus)}
              >
                <SelectTrigger className="w-full" data-testid="filter-residence-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("students_all_residences")}</SelectItem>
                  <SelectItem value="INSIDE_SAKAN">{t("inside_sakan")}</SelectItem>
                  <SelectItem value="OUTSIDE_SAKAN">{t("outside_sakan")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Study Program Filter */}
            {programs.length > 0 && (
              <div className="space-y-1.5">
                <label className="type-label font-medium text-slate-600 block">
                  {t("students_filter_program")}
                </label>
                <Select value={programFilter} onValueChange={setProgramFilter}>
                  <SelectTrigger className="w-full" data-testid="filter-program-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem value="all">{t("students_all_programs")}</SelectItem>
                    {programs.map((p) => (
                      <SelectItem key={p.id} value={p.nameEn}>
                        {lang === "ar" ? p.nameAr || p.nameEn : p.nameEn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Nationality Filter */}
            {distinctNationalities.length > 0 && (
              <div className="space-y-1.5">
                <label className="type-label font-medium text-slate-600 block">
                  {t("students_filter_nationality")}
                </label>
                <Select value={nationalityFilter} onValueChange={setNationalityFilter}>
                  <SelectTrigger className="w-full" data-testid="filter-nationality-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem value="all">{t("students_all_nationalities")}</SelectItem>
                    {distinctNationalities.map((nat) => (
                      <SelectItem key={nat} value={nat}>
                        {getCountryLabel(nat, lang) || nat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Mobile-only Sort Control */}
            <div className="space-y-1.5 sm:hidden pt-1 border-t border-slate-100">
              <label className="type-label font-medium text-slate-600 block">
                {t("sort_by")}
              </label>
              <Select
                value={`${sortField}-${sortOrder}`}
                onValueChange={(val) => {
                  const [f, o] = val.split("-") as [SortField, SortOrder];
                  setSortField(f);
                  setSortOrder(o);
                }}
              >
                <SelectTrigger className="w-full" data-testid="mobile-sort-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name-asc">{t("sort_name_asc")}</SelectItem>
                  <SelectItem value="name-desc">{t("sort_name_desc")}</SelectItem>
                  <SelectItem value="universityId-asc">{t("sort_id_asc")}</SelectItem>
                  <SelectItem value="nationality-asc">{t("nationality")}</SelectItem>
                  <SelectItem value="academicStatus-asc">{t("sort_status")}</SelectItem>
                  <SelectItem value="residenceStatus-asc">{t("sort_residence")}</SelectItem>
                  <SelectItem value="program-asc">{t("program_study")}</SelectItem>
                  <SelectItem value="residency_expiry-asc">
                    {t("students_sort_identity_asc")}
                  </SelectItem>
                  <SelectItem value="residency_expiry-desc">
                    {t("students_sort_identity_desc")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FilterPopover>

          {/* Desktop Sort Pill Select */}
          <div className="hidden sm:block">
            <Select
              value={`${sortField}-${sortOrder}`}
              onValueChange={(val) => {
                const [f, o] = val.split("-") as [SortField, SortOrder];
                setSortField(f);
                setSortOrder(o);
              }}
            >
              <SelectTrigger
                className="w-[178px] rounded-full bg-white border-slate-200 shadow-control type-action font-medium"
                data-testid="sort-select"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="name-asc">{t("sort_name_asc")}</SelectItem>
                <SelectItem value="name-desc">{t("sort_name_desc")}</SelectItem>
                <SelectItem value="universityId-asc">{t("sort_id_asc")}</SelectItem>
                <SelectItem value="nationality-asc">{t("nationality")}</SelectItem>
                <SelectItem value="academicStatus-asc">{t("sort_status")}</SelectItem>
                <SelectItem value="residenceStatus-asc">{t("sort_residence")}</SelectItem>
                <SelectItem value="program-asc">{t("program_study")}</SelectItem>
                <SelectItem value="residency_expiry-asc">
                  {t("students_sort_identity_asc")}
                </SelectItem>
                <SelectItem value="residency_expiry-desc">
                  {t("students_sort_identity_desc")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Empty State or Responsive Table */}
      {sorted.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Users}
            title={t("students_empty_title")}
            description={t("students_empty_desc")}
            action={
              hasAnyFilter ? (
                <Button type="button" variant="pillSecondary" onClick={clearAllFilters}>
                  {t("clear_filters")}
                </Button>
              ) : canManageStudents ? (
                <Button type="button" variant="pillPrimary" onClick={openNew} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("add_student")}</span>
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="w-full overflow-x-hidden md:overflow-x-auto">
            <table className="w-full table-auto border-collapse">
              <thead className="border-b border-slate-100 bg-slate-50/70">
                <tr>
                  {(canManageStudents || canExportStudents) && (
                    <th className="hidden md:table-cell w-10 ps-4 pe-2 py-3 text-center">
                      <Checkbox
                        checked={
                          allVisibleSelected
                            ? true
                            : someVisibleSelected
                              ? "indeterminate"
                              : false
                        }
                        onCheckedChange={toggleSelectAllVisible}
                        aria-label={t("select_all_students")}
                        data-testid="select-all-students-checkbox"
                      />
                    </th>
                  )}
                  <th className="hidden md:table-cell px-3 py-3 text-start whitespace-nowrap">
                    <DesktopSortButton
                      label={t("students_col_student_id")}
                      field="universityId"
                      current={sortField}
                      order={sortOrder}
                      onSort={toggleSort}
                    />
                  </th>
                  <th className="w-full max-w-0 md:w-auto md:max-w-none ps-4 md:ps-3 pe-2 md:pe-3 py-3 text-start">
                    <span className="md:hidden type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("student")}
                    </span>
                    <span className="hidden md:inline-flex">
                      <DesktopSortButton
                        label={t("student")}
                        field="name"
                        current={sortField}
                        order={sortOrder}
                        onSort={toggleSort}
                      />
                    </span>
                  </th>
                  <th className="hidden md:table-cell px-3 py-3 text-start whitespace-nowrap">
                    <DesktopSortButton
                      label={t("students_col_room")}
                      field="residenceStatus"
                      current={sortField}
                      order={sortOrder}
                      onSort={toggleSort}
                    />
                  </th>
                  <th className="hidden lg:table-cell px-3 py-3 text-start whitespace-nowrap">
                    <DesktopSortButton
                      label={t("nationality")}
                      field="nationality"
                      current={sortField}
                      order={sortOrder}
                      onSort={toggleSort}
                    />
                  </th>
                  {canReadSensitive && (
                    <th className="hidden md:table-cell px-3 py-3 text-start whitespace-nowrap">
                      <DesktopSortButton
                        label={t("students_col_identity_expiry")}
                        field="residency_expiry"
                        current={sortField}
                        order={sortOrder}
                        onSort={toggleSort}
                      />
                    </th>
                  )}
                  <th className="px-2 md:px-3 py-3 text-start whitespace-nowrap">
                    <span className="md:hidden type-label font-semibold uppercase tracking-wide text-slate-500">
                      {t("status")}
                    </span>
                    <span className="hidden md:inline-flex">
                      <DesktopSortButton
                        label={t("status")}
                        field="academicStatus"
                        current={sortField}
                        order={sortOrder}
                        onSort={toggleSort}
                      />
                    </span>
                  </th>
                  <th className="ps-2 pe-4 py-3 text-end whitespace-nowrap type-label font-semibold uppercase tracking-wide text-slate-500">
                    <span className="md:hidden">{t("students_col_contact")}</span>
                    <span className="hidden md:inline">{t("actions")}</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {pageRows.map((r) => {
                  const primaryName = getStudentDisplayName(r, lang);
                  const secondaryName =
                    lang === "ar"
                      ? r.englishName && r.englishName !== primaryName
                        ? r.englishName
                        : ""
                      : r.arabicName && r.arabicName !== primaryName
                        ? r.arabicName
                        : "";
                  const isInside = (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
                  const isOnLeave = r.academicStatus === "ON_LEAVE";
                  const isSelected = selectedIds.has(r.id);

                  const residencyType = resolveStudentResidencyType(r);
                  const residencyExpiryInfo = getExpiryInfo(
                    r.residency_expiry || r.iqomah_expiry,
                  );
                  const residencyExpiryTooltip = getExpiryTooltipText(residencyExpiryInfo, t);
                  const isExpiredOrCritical =
                    residencyExpiryInfo.level === "expired" ||
                    residencyExpiryInfo.level === "critical";
                  const isWarning = residencyExpiryInfo.level === "warning";

                  const roomLabel = isInside
                    ? r.room_number
                      ? r.building
                        ? `${r.building}-${r.room_number}`
                        : r.room_number
                      : t("inside_sakan")
                    : t("outside_sakan");

                  return (
                    <tr
                      key={r.id}
                      onClick={() => setQuickViewStudentId(r.id)}
                      data-state={isSelected ? "selected" : undefined}
                      data-testid={`student-row-${r.id}`}
                      className={`cursor-pointer transition-colors hover:bg-slate-50/70 ${
                        isSelected ? "bg-primary/[0.04]" : ""
                      }`}
                    >
                      {/* Desktop Selection Checkbox */}
                      {(canManageStudents || canExportStudents) && (
                        <td
                          className="hidden md:table-cell w-10 ps-4 pe-2 py-3 text-center align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectRow(r.id)}
                            aria-label={primaryName}
                            data-testid={`select-student-${r.id}`}
                          />
                        </td>
                      )}

                      {/* Col 1 (Desktop md+): Student ID */}
                      <td className="hidden md:table-cell px-3 py-3 align-middle whitespace-nowrap type-body font-medium text-slate-700">
                        <span dir="ltr" className="inline-block font-mono tabular-nums">
                          {r.universityId || "—"}
                        </span>
                      </td>

                      {/* Col 2 (Mobile + Desktop): Student Identity */}
                      <td className="w-full max-w-0 md:w-auto md:max-w-none ps-4 md:ps-3 pe-2 md:pe-3 py-3 align-middle">
                        <div className="min-w-0">
                          <div
                            className={`flex items-center gap-1.5 font-semibold text-slate-900 leading-snug ${
                              lang === "ar" ? "text-base sm:text-[15.5px]" : "type-body"
                            }`}
                            data-testid={`quick-view-trigger-${r.id}`}
                          >
                            <span className="truncate">{primaryName}</span>
                            {r.isStaffAssistant &&
                              (isAdmin ? (
                                <Link
                                  href="/staff"
                                  onClick={(e) => e.stopPropagation()}
                                  title={r.staffTitle || t("staff_assistant_badge")}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold leading-none text-teal-800 hover:bg-teal-100 transition-colors"
                                >
                                  <UserCheck className="h-2.5 w-2.5 shrink-0" />
                                  <span>{t("staff_assistant_badge")}</span>
                                </Link>
                              ) : (
                                <span
                                  title={r.staffTitle || t("staff_assistant_badge")}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold leading-none text-teal-800"
                                >
                                  <UserCheck className="h-2.5 w-2.5 shrink-0" />
                                  <span>{t("staff_assistant_badge")}</span>
                                </span>
                              ))}
                          </div>

                          {/* Desktop sub-line: secondary bilingual name */}
                          {secondaryName && (
                            <div
                              className={`hidden md:block mt-0.5 text-start truncate ${
                                lang === "en"
                                  ? "text-[15px] font-medium text-slate-600 leading-snug"
                                  : "type-meta text-slate-500"
                              }`}
                            >
                              <span dir={lang === "en" ? "rtl" : "ltr"}>{secondaryName}</span>
                            </div>
                          )}

                          {/* Mobile sub-line: ID · Room + subtle expiry dot */}
                          <div className="flex md:hidden items-center gap-1.5 type-meta text-slate-500 mt-0.5 min-w-0">
                            {r.universityId && (
                              <span dir="ltr" className="inline-block font-mono tabular-nums shrink-0">
                                {r.universityId}
                              </span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {isInside && r.room_number
                                ? `${t("room")} ${roomLabel}`
                                : roomLabel}
                            </span>
                            {(isExpiredOrCritical || isWarning) && (
                              <span
                                title={residencyExpiryTooltip ?? t("expiring_soon")}
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  isExpiredOrCritical ? "bg-rose-500" : "bg-amber-500"
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Col 3 (Desktop): Room / Residence (plain text, no badge outline) */}
                      <td
                        className="hidden md:table-cell px-3 py-3 align-middle whitespace-nowrap"
                        onClick={(e) => {
                          if (canManageStudents && (isAdmin || r.id !== currentUserId)) {
                            e.stopPropagation();
                          }
                        }}
                      >
                        {canManageStudents && (isAdmin || r.id !== currentUserId) ? (
                          <button
                            type="button"
                            onClick={() => openResidenceModal(r)}
                            title={
                              isInside
                                ? r.room_number
                                  ? `${t("room")} ${roomLabel}`
                                  : t("change_residence_status")
                                : r.address || t("change_residence_status")
                            }
                            className={`type-body font-medium transition-colors hover:text-primary ${
                              isInside ? "text-slate-700" : "text-slate-500"
                            }`}
                          >
                            {isInside && r.room_number ? (
                              <span dir="ltr" className="inline-block font-mono tabular-nums">
                                {roomLabel}
                              </span>
                            ) : (
                              <span>{roomLabel}</span>
                            )}
                          </button>
                        ) : (
                          <span
                            title={
                              canManageStudents && r.id === currentUserId
                                ? t("self_action_forbidden")
                                : undefined
                            }
                            className={`type-body font-medium ${
                              isInside ? "text-slate-700" : "text-slate-500"
                            }`}
                          >
                            {isInside && r.room_number ? (
                              <span dir="ltr" className="inline-block font-mono tabular-nums">
                                {roomLabel}
                              </span>
                            ) : (
                              <span>{roomLabel}</span>
                            )}
                          </span>
                        )}
                      </td>

                      {/* Col 4 (Desktop lg+): Nationality */}
                      <td className="hidden lg:table-cell px-3 py-3 align-middle whitespace-nowrap type-body text-slate-700">
                        {getCountryLabel(r.nationality, lang) || "—"}
                      </td>

                      {/* Col 5 (Desktop md+): Calm 2-Line Identity & Expiry */}
                      {canReadSensitive && (
                        <td className="hidden md:table-cell px-3 py-3 align-middle whitespace-nowrap">
                          <div className="leading-snug">
                            <div className="flex items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="inline-block font-mono tabular-nums text-[13px] font-medium text-slate-800"
                              >
                                {r.residency_number || "—"}
                              </span>
                              <span className="text-[11px] font-medium text-slate-400">
                                {residencyType === "STUDENT_VISA"
                                  ? t("residency_student_visa")
                                  : t("residency_iqomah")}
                              </span>
                            </div>
                            {residencyExpiryInfo.dateStr && (
                              <div
                                className="flex items-center gap-1.5 mt-0.5 type-meta"
                                data-testid={`residency-expiry-badge-${r.id}`}
                              >
                                <span
                                  dir="ltr"
                                  className={`inline-block font-mono tabular-nums ${
                                    isExpiredOrCritical
                                      ? "font-semibold text-rose-600"
                                      : isWarning
                                        ? "font-semibold text-amber-700"
                                        : "text-slate-500"
                                  }`}
                                >
                                  {residencyExpiryInfo.dateStr}
                                </span>
                                {(isExpiredOrCritical || isWarning) && residencyExpiryTooltip && (
                                  <span
                                    className={`text-[11px] font-medium tabular-nums ${
                                      isExpiredOrCritical ? "text-rose-600" : "text-amber-700"
                                    }`}
                                  >
                                    · {residencyExpiryTooltip}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Col 6 (Mobile + Desktop): Academic Status */}
                      <td
                        className="px-2 md:px-3 py-3 align-middle whitespace-nowrap"
                        onClick={(e) => {
                          if (canManageStudents && (isAdmin || r.id !== currentUserId)) {
                            e.stopPropagation();
                          }
                        }}
                      >
                        {canManageStudents && (isAdmin || r.id !== currentUserId) ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                title={t("change_academic_status")}
                                aria-label={t("change_academic_status")}
                                className="inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <StatusBadge
                                  status={isOnLeave ? "on_leave" : "active"}
                                  label={isOnLeave ? t("status_on_leave") : t("status_active")}
                                  dot
                                  className="cursor-pointer transition-opacity hover:opacity-85"
                                />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align={isRtl ? "end" : "start"}>
                              <DropdownMenuLabel className="type-meta text-slate-500">
                                {t("change_academic_status")}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => void updateAcademicStatus(r, "ACTIVE")}
                                className="gap-2 cursor-pointer type-action"
                              >
                                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                                <span>{t("status_active")}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => void updateAcademicStatus(r, "ON_LEAVE")}
                                className="gap-2 cursor-pointer type-action text-amber-700 focus:text-amber-700"
                              >
                                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                <span>{t("status_on_leave")}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <span
                            title={
                              canManageStudents && r.id === currentUserId
                                ? t("self_action_forbidden")
                                : undefined
                            }
                          >
                            <StatusBadge
                              status={isOnLeave ? "on_leave" : "active"}
                              label={isOnLeave ? t("status_on_leave") : t("status_active")}
                              dot
                            />
                          </span>
                        )}
                      </td>

                      {/* Col 7 (Mobile + Desktop): Calm WhatsApp + More Menu (Desktop) / Chevron (Mobile) */}
                      <td
                        className="ps-2 pe-4 py-3 align-middle text-end whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <StudentWhatsAppMenu
                            student={r}
                            mode="row"
                            onCopyPhone={handleCopySinglePhone}
                          />

                          {/* Mobile row-tap chevron */}
                          <button
                            type="button"
                            onClick={() => setQuickViewStudentId(r.id)}
                            aria-label={t("view_quick_details")}
                            className="inline-flex md:hidden h-8 w-6 items-center justify-center text-slate-400 hover:text-slate-700"
                          >
                            <ChevronRight className="h-4 w-4 rtl-flip" />
                          </button>

                          {/* Desktop More Actions Dropdown */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={t("students_action_more")}
                                title={t("students_action_more")}
                                data-testid={`student-more-${r.id}`}
                                className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-48">
                              <DropdownMenuItem
                                onClick={() => setQuickViewStudentId(r.id)}
                                className="gap-2 cursor-pointer type-action"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span>{t("view_quick_details")}</span>
                              </DropdownMenuItem>
                              {canManageStudents && (
                                <>
                                  <DropdownMenuItem
                                    disabled={!isAdmin && r.id === currentUserId}
                                    title={
                                      !isAdmin && r.id === currentUserId
                                        ? t("self_action_forbidden")
                                        : undefined
                                    }
                                    onClick={() => openEdit(r)}
                                    className="gap-2 cursor-pointer type-action"
                                    data-testid={`edit-${r.id}`}
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                    <span>{t("edit_profile")}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={!isAdmin && r.id === currentUserId}
                                    title={
                                      !isAdmin && r.id === currentUserId
                                        ? t("self_action_forbidden")
                                        : undefined
                                    }
                                    onClick={() => openResidenceModal(r)}
                                    className="gap-2 cursor-pointer type-action"
                                  >
                                    <Building2 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                    <span>{t("change_residence_status")}</span>
                                  </DropdownMenuItem>
                                </>
                              )}

                              {(isAdmin || canDelete) && <DropdownMenuSeparator />}

                              {isAdmin && (
                                <DropdownMenuItem
                                  onClick={() => openResetPassword(r)}
                                  className="gap-2 cursor-pointer type-action text-amber-700 focus:text-amber-800"
                                  data-testid={`reset-password-${r.id}`}
                                >
                                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                                  <span>{t("reset_password")}</span>
                                </DropdownMenuItem>
                              )}

                              {canDelete && (
                                <DropdownMenuItem
                                  onClick={() => del(r.id)}
                                  className="gap-2 cursor-pointer type-action text-rose-600 focus:text-rose-700 focus:bg-rose-50"
                                  data-testid={`del-${r.id}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                  <span>{t("delete")}</span>
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:px-5">
            <span className="type-meta text-slate-500 tabular-nums">
              {t("doc_showing_range")
                .replace("{start}", String(startIdx))
                .replace("{end}", String(endIdx))
                .replace("{total}", String(sorted.length))}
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
