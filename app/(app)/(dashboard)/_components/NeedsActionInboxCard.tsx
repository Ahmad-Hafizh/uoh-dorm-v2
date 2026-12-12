"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Phone, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getCountryLabel } from "@/constants/countries";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

type InboxTab = "permissions" | "documents" | "complaints" | "iqomah";

function formatRelativeTime(iso: string, lang: "en" | "ar"): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) {
    return lang === "ar" ? "الآن" : "Just now";
  }
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return lang === "ar" ? `منذ ${mins} د` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "ar" ? `منذ ${hrs} س` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === "ar" ? `منذ ${days} ي` : `${days}d ago`;
}

function formatPermissionType(raw: string, t: (k: string) => string): string {
  const translated = t(raw);
  if (translated && translated !== raw) return translated;
  if (raw === "OUT_OF_TOWN") return "Out of Town";
  if (raw === "OVERNIGHT") return "Overnight";
  if (raw === "VACATION") return "Vacation";
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

const MAX_VISIBLE_ROWS = 5;

export function NeedsActionInboxCard({
  state,
  data,
  className = "",
}: {
  state: AdminDashboardState;
  data: DashboardData;
  className?: string;
}) {
  const {
    t,
    lang,
    busyId,
    approvePermission,
    resolveOverstay,
    approveDocumentRequest,
    resolveComplaint,
  } = state;

  const overstays = useMemo(() => data.overstay_permissions ?? [], [data.overstay_permissions]);
  const pendingPerms = useMemo(
    () => data.recent_permissions_pending ?? [],
    [data.recent_permissions_pending],
  );
  const pendingDocs = useMemo(
    () => data.pending_document_requests ?? [],
    [data.pending_document_requests],
  );
  const openComplaints = useMemo(() => data.open_complaints ?? [], [data.open_complaints]);
  const iqomahList = useMemo(() => data.iqomah_expiring ?? [], [data.iqomah_expiring]);

  const permCount = overstays.length + (data.permissions_pending ?? pendingPerms.length);
  const docCount = (data.documents?.pending ?? 0) + (data.documents?.in_progress ?? 0);
  const complaintCount =
    (data.complaints?.pending ?? 0) + (data.complaints?.in_progress ?? 0);
  const iqomahCount = iqomahList.length;

  const { user, hasAnyScope, hasScope } = useAuth();
  const currentUserId = user ? user.id : null;
  const isAdmin = user ? user.role === "admin" : false;
  const canApprovePerms = hasScope("permissions:approve");
  const canProcessDocs = hasScope("documents:process");
  const canManageComplaints = hasScope("complaints:manage");

  const allowedSet = useMemo(
    () => (data.allowed_modules ? new Set(data.allowed_modules) : null),
    [data.allowed_modules],
  );
  const showPermsTab = allowedSet
    ? allowedSet.has("permissions")
    : hasAnyScope(["permissions:read", "permissions:approve"]);
  const showDocsTab = allowedSet
    ? allowedSet.has("documents")
    : hasAnyScope(["documents:read", "documents:process", "documents:export"]);
  const showComplaintsTab = allowedSet
    ? allowedSet.has("complaints")
    : hasAnyScope(["complaints:read", "complaints:manage"]);
  const showIqomahTab = allowedSet
    ? allowedSet.has("iqomah")
    : hasScope("students:read_sensitive");

  const [selectedTab, setSelectedTab] = useState<InboxTab>("permissions");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const filteredPermissions = useMemo(() => {
    const overstayItems = overstays.map((op) => ({
      kind: "overstay" as const,
      id: op.id,
      userId: op.user_id,
      studentName: op.user_name,
      roomNumber: op.room_number,
      phone: op.phone,
      permissionType: op.permission_type,
      destination: op.destination,
      startDate: op.start_date,
      endDate: op.end_date,
      daysOverdue: op.days_overdue,
      createdAt: op.end_date,
    }));
    const pendingItems = pendingPerms.map((p) => ({
      kind: "pending" as const,
      id: p.id,
      userId: p.user_id,
      studentName: p.user_name,
      roomNumber: p.room_number,
      phone: p.phone,
      permissionType: p.permission_type,
      destination: p.destination,
      startDate: p.start_date,
      endDate: p.end_date ?? "",
      daysOverdue: 0,
      createdAt: p.created_at,
    }));
    const combined = [...overstayItems, ...pendingItems];
    if (!needle) return combined;
    return combined.filter((item) =>
      `${item.studentName} ${item.roomNumber ?? ""} ${item.destination} ${item.permissionType}`
        .toLowerCase()
        .includes(needle),
    );
  }, [overstays, pendingPerms, needle]);

  const filteredDocs = useMemo(() => {
    if (!needle) return pendingDocs;
    return pendingDocs.filter((d) =>
      `${d.user_name} ${d.room_number ?? ""} ${d.document_name_en} ${d.document_name_ar ?? ""} ${d.notes}`
        .toLowerCase()
        .includes(needle),
    );
  }, [pendingDocs, needle]);

  const filteredComplaints = useMemo(() => {
    if (!needle) return openComplaints;
    return openComplaints.filter((c) =>
      `${c.user_name} ${c.room_number ?? ""} ${c.title} ${c.ticket_number} ${c.category_name}`
        .toLowerCase()
        .includes(needle),
    );
  }, [openComplaints, needle]);

  const filteredIqomah = useMemo(() => {
    if (!needle) return iqomahList;
    return iqomahList.filter((item) =>
      `${item.full_name} ${item.room_number ?? ""} ${item.iqomah_number} ${item.nationality}`
        .toLowerCase()
        .includes(needle),
    );
  }, [iqomahList, needle]);

  const tabs = useMemo(() => {
    const allTabs: {
      key: InboxTab;
      label: string;
      count: number;
      urgent?: boolean;
      href: string;
      visible: boolean;
    }[] = [
      {
        key: "permissions",
        label: t("permissions"),
        count: permCount,
        urgent: overstays.length > 0,
        href: "/permissions",
        visible: showPermsTab,
      },
      {
        key: "documents",
        label: t("documents"),
        count: docCount,
        href: "/documents",
        visible: showDocsTab,
      },
      {
        key: "complaints",
        label: t("complaints"),
        count: complaintCount,
        href: "/complaints",
        visible: showComplaintsTab,
      },
      {
        key: "iqomah",
        label: lang === "ar" ? "إقامات ≤60 يوم" : "Iqama ≤60d",
        count: iqomahCount,
        href: "/students",
        visible: showIqomahTab,
      },
    ];
    return allTabs.filter((tb) => tb.visible);
  }, [
    t,
    lang,
    permCount,
    overstays.length,
    docCount,
    complaintCount,
    iqomahCount,
    showPermsTab,
    showDocsTab,
    showComplaintsTab,
    showIqomahTab,
  ]);

  const activeTabMeta = tabs.find((tb) => tb.key === selectedTab) ?? tabs[0];
  const activeTab: InboxTab = activeTabMeta?.key ?? "permissions";

  const activeTotalFiltered =
    activeTab === "permissions"
      ? filteredPermissions.length
      : activeTab === "documents"
        ? filteredDocs.length
        : activeTab === "complaints"
          ? filteredComplaints.length
          : filteredIqomah.length;

  const visibleCount = Math.min(MAX_VISIBLE_ROWS, activeTotalFiltered);
  const isEmpty = !activeTabMeta || activeTotalFiltered === 0;

  if (tabs.length === 0) return null;

  return (
    <section
      className={`rounded-card border border-[#EAEFF5] bg-white p-4 sm:p-6 shadow-card ${className}`}
      data-testid="needs-action-inbox"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
          <h2 className="text-lg sm:text-base font-bold text-slate-900 tracking-tight">
            {t("dash_needs_action")}
          </h2>

          <div
            role="tablist"
            aria-label={t("dash_needs_action")}
            className="flex w-full sm:w-auto flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-slate-100 p-1 sm:p-[0.1875rem]"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(tab.key)}
                  data-testid={`inbox-tab-${tab.key}`}
                  className={`inline-flex h-8 sm:h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm sm:text-xs transition-all ${
                    isActive
                      ? "bg-white font-semibold text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                      : "font-normal text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1.5 text-[0.625rem] font-bold tabular-nums ${
                      tab.urgent
                        ? "bg-rose-100 text-rose-600"
                        : isActive
                          ? "bg-slate-100 text-slate-700"
                          : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Pill */}
        <div className="relative w-full sm:w-[13.75rem]">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("dash_search_placeholder")}
            data-testid="inbox-search-input"
            className="h-10 sm:h-[2.125rem] w-full rounded-full bg-slate-100/90 ps-8.5 pe-3.5 text-sm sm:text-xs text-slate-800 placeholder:text-slate-400 focus:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </div>

      {/* Responsive Inbox: Stacked Mobile Cards (< md) + 6-Column Table (>= md) */}
      <div className="mt-4">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-10 text-center">
            <p className="text-sm text-slate-500">{t("dash_all_caught_up")}</p>
            <Link
              href={activeTabMeta.href}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <span>{t("dash_view_all")}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Action Cards (< 768px) */}
            <div className="space-y-3 md:hidden">
              {activeTab === "permissions" &&
                filteredPermissions.slice(0, MAX_VISIBLE_ROWS).map((item) => {
                  const isBusy = busyId === item.id;
                  return (
                    <div
                      key={`m-${item.kind}-${item.id}`}
                      className="rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-semibold text-slate-900">
                          {item.studentName}
                        </span>
                        {item.kind === "overstay" ? (
                          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-rose-50 px-2 text-xs font-semibold text-rose-600 tabular-nums">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                            {t("overstay_badge")} +{item.daysOverdue}d
                          </span>
                        ) : (
                          <span className="inline-flex h-6 shrink-0 items-center rounded-md bg-blue-50 px-2 text-xs font-semibold text-[#2563EB]">
                            {t("pending")}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600">
                        <span className="font-medium text-slate-700 tabular-nums">
                          {item.roomNumber || "—"}
                        </span>
                        {" · "}
                        {formatPermissionType(item.permissionType, t)}
                        {item.destination ? ` · ${item.destination}` : ""}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-400 tabular-nums">
                          {item.kind === "overstay"
                            ? t("dash_overdue")
                            : formatRelativeTime(item.createdAt, lang)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {item.kind === "overstay" ? (
                            <>
                              {item.phone && (
                                <a
                                  href={`tel:${item.phone}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                                >
                                  <Phone className="h-3 w-3 text-slate-500" />
                                  {t("dash_call")}
                                </a>
                              )}
                              {canApprovePerms && (
                                <button
                                  type="button"
                                  disabled={isBusy || (!isAdmin && item.userId === currentUserId)}
                                  title={!isAdmin && item.userId === currentUserId ? t("self_action_forbidden") : undefined}
                                  onClick={() => void resolveOverstay(item.id)}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#2563EB] disabled:opacity-50"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  {lang === "ar" ? "تسجيل العودة" : "Log Return"}
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <Link
                                href="/permissions"
                                className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                              >
                                {t("review")}
                              </Link>
                              {canApprovePerms && (
                                <button
                                  type="button"
                                  disabled={isBusy || (!isAdmin && item.userId === currentUserId)}
                                  title={!isAdmin && item.userId === currentUserId ? t("self_action_forbidden") : undefined}
                                  onClick={() => void approvePermission(item.id)}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#2563EB] disabled:opacity-50"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  {t("approve")}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

              {activeTab === "documents" &&
                filteredDocs.slice(0, MAX_VISIBLE_ROWS).map((doc) => {
                  const isBusy = busyId === doc.id;
                  const docTitle =
                    lang === "ar" && doc.document_name_ar
                      ? doc.document_name_ar
                      : doc.document_name_en;
                  const isPending = doc.status === "PENDING";
                  return (
                    <div
                      key={`m-doc-${doc.id}`}
                      className="rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-semibold text-slate-900">
                          {doc.user_name}
                        </span>
                        <span
                          className={`inline-flex h-6 shrink-0 items-center rounded-md px-2 text-xs font-semibold ${
                            isPending
                              ? "bg-blue-50 text-[#2563EB]"
                              : "bg-indigo-50 text-indigo-600"
                          }`}
                        >
                          {t(doc.status.toLowerCase()) || doc.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        <span className="font-medium text-slate-700 tabular-nums">
                          {doc.room_number || "—"}
                        </span>
                        {" · "}
                        {docTitle}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-400 tabular-nums">
                          {formatRelativeTime(doc.updated_at || doc.created_at, lang)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href="/documents"
                            className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                          >
                            {t("review")}
                          </Link>
                          {isPending && canProcessDocs && (
                            <button
                              type="button"
                              disabled={isBusy || (!isAdmin && doc.user_id === currentUserId)}
                              title={!isAdmin && doc.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                              onClick={() => void approveDocumentRequest(doc.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#2563EB] disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                              {t("approve")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

              {activeTab === "complaints" &&
                filteredComplaints.slice(0, MAX_VISIBLE_ROWS).map((c) => {
                  const isBusy = busyId === c.id;
                  const isUrgent = c.priority === "URGENT";
                  const isHigh = c.priority === "HIGH";
                  return (
                    <div
                      key={`m-comp-${c.id}`}
                      className="rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-semibold text-slate-900">
                          {c.user_name}
                        </span>
                        <span
                          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold ${
                            isUrgent
                              ? "bg-rose-50 text-rose-600"
                              : isHigh
                                ? "bg-amber-50 text-amber-700"
                                : "bg-blue-50 text-[#2563EB]"
                          }`}
                        >
                          {isUrgent && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                          {c.priority}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        <span className="font-medium text-slate-700 tabular-nums">
                          {c.room_number || "—"}
                        </span>
                        {" · "}
                        {c.title}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-400 tabular-nums">
                          {formatRelativeTime(c.updated_at || c.created_at, lang)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Link
                            href="/complaints"
                            className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                          >
                            {t("review")}
                          </Link>
                          {canManageComplaints && (
                            <button
                              type="button"
                              disabled={isBusy || (!isAdmin && c.user_id === currentUserId)}
                              title={!isAdmin && c.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                              onClick={() => void resolveComplaint(c.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#2563EB] disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                              {t("dash_resolve")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

              {activeTab === "iqomah" &&
                filteredIqomah.slice(0, MAX_VISIBLE_ROWS).map((s) => {
                  const expired = s.days_left < 0;
                  const urgent = s.days_left <= 14;
                  return (
                    <div
                      key={`m-iq-${s.id}`}
                      className="rounded-2xl border border-[#EAEFF5] bg-[#FAFBFD] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-semibold text-slate-900">
                          {s.full_name}
                        </span>
                        <span
                          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold tabular-nums ${
                            expired
                              ? "bg-rose-50 text-rose-600"
                              : urgent
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {expired
                            ? `${t("dash_expired")} (${Math.abs(s.days_left)}d)`
                            : `${s.days_left} ${t("days_left")}`}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 tabular-nums">
                        {s.room_number || "—"} · {s.iqomah_number || "—"}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-400 tabular-nums">
                          {s.iqomah_expiry}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {s.phone && (
                            <a
                              href={`tel:${s.phone}`}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                            >
                              <Phone className="h-3 w-3 text-slate-500" />
                              {t("dash_call")}
                            </a>
                          )}
                          <Link
                            href="/students"
                            className="inline-flex h-8 items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#2563EB]"
                          >
                            {t("review")}
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Tablet & Desktop 6-Column Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[42.5rem] text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] text-xs font-semibold text-slate-500">
                <th className="rounded-s-xl px-4 py-2.5 text-start font-semibold">
                  {t("student")}
                </th>
                <th className="px-4 py-2.5 text-start font-semibold">{t("room")}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{t("dash_col_details")}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{t("status")}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{t("dash_col_updated")}</th>
                <th className="rounded-e-xl px-4 py-2.5 text-end font-semibold">
                  {t("dash_col_action")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* TAB 1: PERMISSIONS (Overstays + Pending) */}
              {activeTab === "permissions" &&
                filteredPermissions.slice(0, MAX_VISIBLE_ROWS).map((item) => {
                  const isBusy = busyId === item.id;
                  return (
                    <tr
                      key={`${item.kind}-${item.id}`}
                      data-testid={
                        item.kind === "overstay"
                          ? `overstay-row-${item.id}`
                          : `dash-perm-${item.id}`
                      }
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <span className="text-base font-semibold text-slate-900">
                          {item.studentName}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {item.roomNumber || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <span>{formatPermissionType(item.permissionType, t)}</span>
                        {item.destination && (
                          <span className="text-slate-500"> · {item.destination}</span>
                        )}
                        {item.kind === "overstay" ? (
                          <span className="text-slate-500">
                            {" "}
                            · {lang === "ar" ? "تجاوز وقت العودة (GPS)" : "Missed GPS return"}
                          </span>
                        ) : (
                          <span className="text-slate-500 tabular-nums">
                            {" "}
                            · {item.startDate}
                            {item.endDate ? ` – ${item.endDate}` : ""}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.kind === "overstay" ? (
                          <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-rose-50 px-2.5 text-xs font-semibold text-rose-600 tabular-nums">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                            <span>
                              {t("overstay_badge")} +{item.daysOverdue}d
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex h-6 items-center rounded-md bg-blue-50 px-2.5 text-xs font-semibold text-[#2563EB]">
                            {t("pending")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {item.kind === "overstay"
                          ? t("dash_overdue")
                          : formatRelativeTime(item.createdAt, lang)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {item.kind === "overstay" ? (
                            <>
                              {item.phone && (
                                <a
                                  href={`tel:${item.phone}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                                >
                                  <Phone className="h-3 w-3 text-slate-500" />
                                  {t("dash_call")}
                                </a>
                              )}
                              {canApprovePerms && (
                                <button
                                  type="button"
                                  disabled={isBusy || (!isAdmin && item.userId === currentUserId)}
                                  title={!isAdmin && item.userId === currentUserId ? t("self_action_forbidden") : undefined}
                                  onClick={() => void resolveOverstay(item.id)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  {lang === "ar" ? "تسجيل العودة" : "Log Return"}
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <Link
                                href="/permissions"
                                className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                              >
                                {t("review")}
                              </Link>
                              {canApprovePerms && (
                                <button
                                  type="button"
                                  disabled={isBusy || (!isAdmin && item.userId === currentUserId)}
                                  title={!isAdmin && item.userId === currentUserId ? t("self_action_forbidden") : undefined}
                                  onClick={() => void approvePermission(item.id)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  {t("approve")}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {/* TAB 2: DOCUMENTS */}
              {activeTab === "documents" &&
                filteredDocs.slice(0, MAX_VISIBLE_ROWS).map((doc) => {
                  const isBusy = busyId === doc.id;
                  const docTitle =
                    lang === "ar" && doc.document_name_ar
                      ? doc.document_name_ar
                      : doc.document_name_en;
                  const isPending = doc.status === "PENDING";
                  return (
                    <tr
                      key={doc.id}
                      data-testid={`dash-doc-${doc.id}`}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <span className="text-base font-semibold text-slate-900">
                          {doc.user_name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {doc.room_number || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">{docTitle}</span>
                        {doc.notes && (
                          <span className="text-slate-500"> · {doc.notes.slice(0, 60)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${
                            isPending
                              ? "bg-blue-50 text-[#2563EB]"
                              : "bg-indigo-50 text-indigo-600"
                          }`}
                        >
                          {t(doc.status.toLowerCase()) || doc.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {formatRelativeTime(doc.updated_at || doc.created_at, lang)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href="/documents"
                            className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            {t("review")}
                          </Link>
                          {isPending && canProcessDocs && (
                            <button
                              type="button"
                              disabled={isBusy || (!isAdmin && doc.user_id === currentUserId)}
                              title={!isAdmin && doc.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                              onClick={() => void approveDocumentRequest(doc.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                              {t("approve")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {/* TAB 3: COMPLAINTS */}
              {activeTab === "complaints" &&
                filteredComplaints.slice(0, MAX_VISIBLE_ROWS).map((c) => {
                  const isBusy = busyId === c.id;
                  const isUrgent = c.priority === "URGENT";
                  const isHigh = c.priority === "HIGH";
                  return (
                    <tr
                      key={c.id}
                      data-testid={`dash-complaint-${c.id}`}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <span className="text-base font-semibold text-slate-900">
                          {c.user_name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {c.room_number || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">{c.title}</span>
                        <span className="text-slate-500">
                          {" "}
                          · {c.category_name} · {c.ticket_number}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${
                            isUrgent
                              ? "bg-rose-50 text-rose-600"
                              : isHigh
                                ? "bg-amber-50 text-amber-700"
                                : "bg-blue-50 text-[#2563EB]"
                          }`}
                        >
                          {isUrgent && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                          <span>
                            {c.priority} · {t(c.status.toLowerCase()) || c.status}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {formatRelativeTime(c.updated_at || c.created_at, lang)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href="/complaints"
                            className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            {t("review")}
                          </Link>
                          {canManageComplaints && (
                            <button
                              type="button"
                              disabled={isBusy || (!isAdmin && c.user_id === currentUserId)}
                              title={!isAdmin && c.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                              onClick={() => void resolveComplaint(c.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                              {t("dash_resolve")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {/* TAB 4: IQAMA EXPIRING <= 60 DAYS */}
              {activeTab === "iqomah" &&
                filteredIqomah.slice(0, MAX_VISIBLE_ROWS).map((s) => {
                  const expired = s.days_left < 0;
                  const urgent = s.days_left <= 14;
                  return (
                    <tr
                      key={s.id}
                      data-testid={`expiring-row-${s.id}`}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <span className="text-base font-semibold text-slate-900">
                          {s.full_name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {s.room_number || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        <span>{s.iqomah_number || "—"}</span>
                        {s.nationality && (
                          <span className="text-slate-500">
                            {" "}
                            · {getCountryLabel(s.nationality, lang)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold tabular-nums ${
                            expired
                              ? "bg-rose-50 text-rose-600"
                              : urgent
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {expired && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                          <span>
                            {expired
                              ? `${t("dash_expired")} (${Math.abs(s.days_left)}d)`
                              : `${s.days_left} ${t("days_left")}`}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                        {s.iqomah_expiry}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {s.phone && (
                            <a
                              href={`tel:${s.phone}`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                              <Phone className="h-3 w-3 text-slate-500" />
                              {t("dash_call")}
                            </a>
                          )}
                          <Link
                            href="/students"
                            className="inline-flex h-8 items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE]"
                          >
                            {t("review")}
                          </Link>
                        </div>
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

      {/* Footer Row: Showing X of Y + View all Y -> */}
      {!isEmpty && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {lang === "ar"
              ? `عرض ${visibleCount} من ${activeTabMeta.count} · ${activeTabMeta.label}`
              : `Showing ${visibleCount} of ${activeTabMeta.count} ${activeTabMeta.label.toLowerCase()}`}
          </span>
          <Link
            href={activeTabMeta.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] transition-colors hover:underline"
          >
            <span>
              {lang === "ar"
                ? `عرض الكل (${activeTabMeta.count})`
                : `View all ${activeTabMeta.count} ${activeTabMeta.label.toLowerCase()}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
          </Link>
        </div>
      )}
    </section>
  );
}
