"use client";

import { useMemo, useState } from "react";
import {
  Bus,
  CalendarCheck,
  Car,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Phone,
  Plane,
  Search,
  TrainFront,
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
import { PERMISSION_TYPES } from "../_lib/constants";
import { Permission } from "../_lib/types";
import { PermissionsPageState } from "../_lib/usePermissionsPage";
import { PermissionDetailDialog } from "./PermissionDetailDialog";

const PAGE_SIZE = 10;

function TransportIcon({ mode }: { mode?: string | null }) {
  const m = (mode || "").toLowerCase();
  if (m === "flight") return <Plane className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
  if (m === "train") return <TrainFront className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
  if (m === "car") return <Car className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
  return <Bus className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
}

export function PermissionsWorkspaceCard({ state }: { state: PermissionsPageState }) {
  const {
    user,
    isAdmin,
    canApprovePermissions,
    t,
    lang,
    isStaff,
    filteredStaffRows,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterType,
    setFilterType,
    actionLoadingId,
    setEdit,
    setRejectTarget,
    setRejectNote,
    handleQuickStaffApprove,
    handleQuickMarkReturned,
    isPast24Hours,
    isPastEndDate,
  } = state;

  const [page, setPage] = useState(1);
  const [detailTarget, setDetailTarget] = useState<Permission | null>(null);

  const totalPages = Math.max(1, Math.ceil(filteredStaffRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStaffRows.slice(start, start + PAGE_SIZE);
  }, [filteredStaffRows, safePage]);

  if (!isStaff) return null;

  const statusOptions = [
    { key: "ALL", label: t("all_statuses") },
    { key: "PENDING", label: t("PENDING") },
    { key: "ACTIVE", label: t("ACTIVE") },
    { key: "OVERDUE", label: lang === "ar" ? "متأخر" : "Overdue" },
    { key: "COMPLETED", label: t("COMPLETED") },
  ];

  const getRowMeta = (r: Permission) => {
    const normStatus = (r.status || "").toUpperCase();
    const normType = (r.permission_type || "").toUpperCase();
    const isAutoStarted = normStatus === "APPROVED" && isPast24Hours(r.start_date);
    const effectiveStatus = isAutoStarted ? "ACTIVE" : normStatus;
    const isOverdue =
      (effectiveStatus === "ACTIVE" || effectiveStatus === "APPROVED") && isPastEndDate(r.end_date);

    let statusLabel = t(effectiveStatus) || effectiveStatus;
    let statusClass = "bg-slate-100 text-slate-600";
    if (isOverdue) {
      statusLabel = t("overstay_badge");
      statusClass = "bg-rose-50 text-rose-600";
    } else if (effectiveStatus === "ACTIVE") {
      statusClass = "bg-emerald-50 text-emerald-700";
    } else if (effectiveStatus === "PENDING") {
      statusClass = "bg-blue-50 text-[#2563EB]";
    } else if (effectiveStatus === "APPROVED") {
      statusClass = "bg-sky-50 text-sky-700";
    } else if (effectiveStatus === "REJECTED" || effectiveStatus === "CANCELLED") {
      statusClass = "bg-rose-50 text-rose-600";
    }

    const typePillClass =
      normType === "VACATION"
        ? "bg-indigo-50 text-indigo-600"
        : normType === "OVERNIGHT"
          ? "bg-amber-50 text-amber-700"
          : "bg-blue-50 text-[#2563EB]";

    const shortTypeLabel =
      normType === "OUT_OF_TOWN"
        ? lang === "ar"
          ? "خارج المدينة"
          : "Domestic"
        : normType === "VACATION"
          ? lang === "ar"
            ? "إجازة"
            : "Vacation"
          : lang === "ar"
            ? "مبيت"
            : "Overnight";

    const destinationText = r.destination || r.overnight_address || r.reason || "—";

    return {
      effectiveStatus,
      isOverdue,
      statusLabel,
      statusClass,
      typePillClass,
      shortTypeLabel,
      destinationText,
    };
  };

  const renderActions = (r: Permission, effectiveStatus: string, isOverdue: boolean) => {
    const isBusy = actionLoadingId === r.id;
    const isSelfRow = Boolean(!isAdmin && user && r.user_id === user.id);
    const canAct = canApprovePermissions && !isSelfRow;
    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {isOverdue && r.phone && (
          <a
            href={`tel:${r.phone}`}
            onClick={(e) => e.stopPropagation()}
            aria-label={t("dash_call")}
            title={t("dash_call")}
            className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Phone className="h-3.5 w-3.5" />
          </a>
        )}
        {canApprovePermissions && (
          <button
            type="button"
            disabled={isSelfRow}
            title={isSelfRow ? t("self_action_forbidden") : undefined}
            onClick={(e) => {
              e.stopPropagation();
              setEdit(r);
            }}
            data-testid={`perm-update-${r.id}`}
            className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t("update")}
          </button>
        )}
        {isOverdue && canApprovePermissions && (
          <button
            type="button"
            disabled={isBusy || !canAct}
            title={isSelfRow ? t("self_action_forbidden") : undefined}
            onClick={(e) => {
              e.stopPropagation();
              void handleQuickMarkReturned(r.id);
            }}
            data-testid={`perm-log-return-${r.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
          >
            {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
            {lang === "ar" ? "تسجيل العودة" : "Log Return"}
          </button>
        )}
        {!isOverdue && effectiveStatus === "PENDING" && canApprovePermissions && (
          <>
            <button
              type="button"
              disabled={isBusy || !canAct}
              title={isSelfRow ? t("self_action_forbidden") : undefined}
              onClick={(e) => {
                e.stopPropagation();
                setRejectTarget(r);
                setRejectNote("");
              }}
              data-testid={`perm-reject-${r.id}`}
              className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
            >
              {t("reject")}
            </button>
            <button
              type="button"
              disabled={isBusy || !canAct}
              title={isSelfRow ? t("self_action_forbidden") : undefined}
              onClick={(e) => {
                e.stopPropagation();
                void handleQuickStaffApprove(r.id);
              }}
              data-testid={`perm-approve-${r.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
            >
              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
              {t("approve")}
            </button>
          </>
        )}
      </div>
    );
  };

  const rangeStart = filteredStaffRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredStaffRows.length);

  const activeFilterCount = (filterStatus !== "ALL" ? 1 : 0) + (filterType !== "ALL" ? 1 : 0);

  return (
    <section
      className="rounded-card border border-[#EAEFF5] bg-white p-4 sm:p-6 shadow-card"
      data-testid="permissions-workspace-card"
    >
      {/* Toolbar: Search on start, single unified Filter dropdown on end (same row on mobile & desktop) */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-[26rem]">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={t("search_permissions_placeholder")}
            data-testid="search-permissions-input"
            className="h-10 sm:h-9 w-full rounded-full bg-slate-100/90 ps-8.5 pe-3.5 type-control sm:type-meta text-slate-800 placeholder:text-slate-400 focus:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <FilterPopover
          activeCount={activeFilterCount}
          onReset={() => {
            setFilterStatus("ALL");
            setFilterType("ALL");
            setPage(1);
          }}
          testId="perm-filter-btn"
        >
          <div className="space-y-1.5">
            <Label className="type-label font-semibold text-slate-600">{t("status")}</Label>
            <Select
              value={filterStatus}
              onValueChange={(v) => {
                setFilterStatus(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="bg-white" data-testid="perm-status-select">
                <SelectValue placeholder={t("all_statuses")} />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.key} value={opt.key}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="type-label font-semibold text-slate-600">
              {lang === "ar" ? "النوع" : "Type"}
            </Label>
            <Select
              value={filterType}
              onValueChange={(v) => {
                setFilterType(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="bg-white" data-testid="perm-type-select">
                <SelectValue placeholder={t("all_types")} />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="ALL">{t("all_types")}</SelectItem>
                {PERMISSION_TYPES.map((typeKey) => (
                  <SelectItem key={typeKey} value={typeKey}>
                    {t(typeKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </FilterPopover>
      </div>

      {/* Content */}
      <div className="mt-4">
        {pageRows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title={t("no_data")} />
        ) : (
          <>
            {/* Mobile Stacked Cards (< 768px) */}
            <div className="space-y-3 md:hidden">
              {pageRows.map((r) => {
                const {
                  effectiveStatus,
                  isOverdue,
                  statusLabel,
                  statusClass,
                  typePillClass,
                  shortTypeLabel,
                  destinationText,
                } = getRowMeta(r);
                return (
                  <div
                    key={`m-perm-${r.id}`}
                    onClick={() => setDetailTarget(r)}
                    className="cursor-pointer rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-4 space-y-2.5 transition-colors hover:border-slate-300/80"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-base font-semibold text-slate-900 truncate">
                          {r.user_name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                          <span>{r.room_number || "—"}</span>
                          <span>·</span>
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[0.6875rem] font-semibold ${typePillClass}`}
                          >
                            {shortTypeLabel}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${statusClass}`}
                      >
                        {isOverdue && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                        {statusLabel}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-slate-800">{destinationText}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                      <span>
                        {r.start_date} → {r.end_date}
                      </span>
                      {r.transportation_mode && (
                        <span className="inline-flex items-center gap-1 capitalize">
                          <TransportIcon mode={r.transportation_mode} />
                          {t(r.transportation_mode) || r.transportation_mode}
                        </span>
                      )}
                    </div>

                    {r.admin_note && (
                      <div className="rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-xs text-slate-600">
                        {r.admin_note}
                      </div>
                    )}

                    <div className="flex items-center justify-end pt-1">
                      {renderActions(r, effectiveStatus, isOverdue)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet 8-Column Table (Student, Room, Type, Destination all separated) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[60rem] text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] text-xs font-semibold text-slate-500">
                    <th className="rounded-s-xl px-4 py-2.5 text-start font-semibold">
                      {t("student")}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">{t("room")}</th>
                    <th className="px-4 py-2.5 text-start font-semibold">
                      {lang === "ar" ? "النوع" : "Type"}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">
                      {lang === "ar" ? "الوجهة" : "Destination"}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">
                      {lang === "ar" ? "التواريخ والنقل" : "Dates & Transport"}
                    </th>
                    <th className="px-4 py-2.5 text-start font-semibold">{t("status")}</th>
                    <th className="px-4 py-2.5 text-start font-semibold">{t("admin_note")}</th>
                    <th className="rounded-e-xl px-4 py-2.5 text-end font-semibold">
                      {t("dash_col_action")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((r) => {
                    const {
                      effectiveStatus,
                      isOverdue,
                      statusLabel,
                      statusClass,
                      typePillClass,
                      shortTypeLabel,
                      destinationText,
                    } = getRowMeta(r);
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setDetailTarget(r)}
                        data-testid={`permission-row-${r.id}`}
                        className="cursor-pointer transition-colors hover:bg-slate-50/70"
                      >
                        {/* Col 1: Student */}
                        <td className="px-4 py-3.5">
                          <span className="text-[0.9375rem] font-semibold text-slate-900">
                            {r.user_name}
                          </span>
                        </td>

                        {/* Col 2: Room */}
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
                          {r.room_number || "—"}
                        </td>

                        {/* Col 3: Type (Separated) */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${typePillClass}`}
                          >
                            {shortTypeLabel}
                          </span>
                        </td>

                        {/* Col 4: Destination (Separated) */}
                        <td className="px-4 py-3.5">
                          <span className="block max-w-[13rem] truncate text-xs font-semibold text-slate-800">
                            {destinationText}
                          </span>
                        </td>

                        {/* Col 4: Dates & Transport */}
                        <td className="px-4 py-3.5 tabular-nums">
                          <div className="text-xs font-medium text-slate-700 whitespace-nowrap">
                            {r.start_date} → {r.end_date}
                          </div>
                          {r.transportation_mode && (
                            <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500 capitalize">
                              <TransportIcon mode={r.transportation_mode} />
                              <span>{t(r.transportation_mode) || r.transportation_mode}</span>
                            </div>
                          )}
                        </td>

                        {/* Col 5: Status */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${statusClass}`}
                          >
                            {isOverdue && (
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                            )}
                            <span>{statusLabel}</span>
                          </span>
                        </td>

                        {/* Col 6: Admin Note Preview */}
                        <td className="px-4 py-3.5">
                          <span className="block max-w-[11rem] truncate text-xs text-slate-500">
                            {r.admin_note?.trim() || "—"}
                          </span>
                        </td>

                        {/* Col 7: Quick Actions */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {renderActions(r, effectiveStatus, isOverdue)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Footer Row: Count + Pagination */}
      {filteredStaffRows.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {lang === "ar"
              ? `عرض ${rangeStart}–${rangeEnd} من ${filteredStaffRows.length} تصريح`
              : `Showing ${rangeStart}–${rangeEnd} of ${filteredStaffRows.length} permissions`}
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-[#F8FAFC] text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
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
                        ? "bg-[#2563EB] text-white"
                        : "border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-[#F8FAFC] text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5 rtl-flip" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full Permission Detail Modal (opens on row/card click or Details button) */}
      <PermissionDetailDialog
        permission={detailTarget}
        onClose={() => setDetailTarget(null)}
        state={state}
      />
    </section>
  );
}
