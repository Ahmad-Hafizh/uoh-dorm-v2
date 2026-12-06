"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Inbox, Loader2, Phone, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getCountryLabel } from "@/constants/countries";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

type InboxTab = "permissions" | "documents" | "complaints" | "iqomah";

function formatRelativeTime(iso: string, t: (key: string) => string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) {
    return t("rel_just_now");
  }
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return t("rel_minutes_ago").replace("{count}", String(mins));
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("rel_hours_ago").replace("{count}", String(hrs));
  const days = Math.floor(hrs / 24);
  return t("rel_days_ago").replace("{count}", String(days));
}

function isDepartingSoon(startDateIso: string): boolean {
  const startMs = new Date(`${startDateIso}T00:00:00+03:00`).getTime();
  const diffDays = (startMs - Date.now()) / (24 * 60 * 60 * 1000);
  return diffDays >= -1 && diffDays <= 2;
}

export function NeedsActionInboxCard({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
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

  const [activeTab, setActiveTab] = useState<InboxTab>("permissions");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const filteredPermissions = useMemo(() => {
    const overstayItems = overstays.map((op) => ({
      kind: "overstay" as const,
      id: op.id,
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

  const tabs: {
    key: InboxTab;
    label: string;
    count: number;
    urgent?: boolean;
    href: string;
  }[] = [
    {
      key: "permissions",
      label: t("permissions"),
      count: permCount,
      urgent: overstays.length > 0,
      href: "/permissions",
    },
    {
      key: "documents",
      label: t("documents"),
      count: docCount,
      href: "/documents",
    },
    {
      key: "complaints",
      label: t("complaints"),
      count: complaintCount,
      href: "/complaints",
    },
    {
      key: "iqomah",
      label: t("dash_iqomah_60d"),
      count: iqomahCount,
      href: "/students",
    },
  ];

  const activeTabMeta = tabs.find((tb) => tb.key === activeTab)!;

  const isEmpty =
    (activeTab === "permissions" && filteredPermissions.length === 0) ||
    (activeTab === "documents" && filteredDocs.length === 0) ||
    (activeTab === "complaints" && filteredComplaints.length === 0) ||
    (activeTab === "iqomah" && filteredIqomah.length === 0);

  return (
    <section
      className="rounded-card border border-border-subtle bg-white p-4 sm:p-6 shadow-card"
      data-testid="needs-action-inbox"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0 max-w-full">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            {t("dash_needs_action")}
          </h2>

          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as InboxTab)}
            className="max-w-full"
          >
            <TabsList
              variant="pill"
              aria-label={t("dash_needs_action")}
              className="max-w-full overflow-x-auto"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <TabsTrigger
                    key={tab.key}
                    value={tab.key}
                    data-testid={`inbox-tab-${tab.key}`}
                    className="h-9 sm:h-7"
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums ${
                        tab.urgent
                          ? "bg-rose-50 text-rose-600"
                          : isActive
                            ? "bg-slate-100 text-slate-700"
                            : "bg-slate-200/80 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        {/* Search Pill */}
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("dash_search_placeholder")}
            data-testid="inbox-search-input"
            className="rounded-full border-transparent bg-slate-100/90 ps-9 pe-3.5 shadow-none focus-visible:bg-slate-100"
          />
        </div>
      </div>

      {/* Table */}
      <div className="mt-4">
        {isEmpty ? (
          <EmptyState
            icon={Inbox}
            title={t("dash_all_caught_up")}
            action={
              <Button
                asChild
                variant="pillSecondary"
                size="sm"
                className="gap-1.5 text-primary hover:text-primary-hover"
              >
                <Link href={activeTabMeta.href}>
                  <span>{t("dash_view_all")}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 rtl-flip" />
                </Link>
              </Button>
            }
          />
        ) : (
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="rounded-s-lg">{t("dash_col_student_room")}</TableHead>
                <TableHead>{t("dash_col_details")}</TableHead>
                <TableHead>{t("dash_col_status")}</TableHead>
                <TableHead>{t("dash_col_updated")}</TableHead>
                <TableHead className="rounded-e-lg text-end">{t("dash_col_action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* TAB 1: PERMISSIONS (Overstays + Pending) */}
              {activeTab === "permissions" &&
                filteredPermissions.slice(0, 8).map((item) => {
                  const isBusy = busyId === item.id;
                  const departsSoon =
                    item.kind === "pending" && isDepartingSoon(item.startDate);
                  return (
                    <TableRow
                      key={`${item.kind}-${item.id}`}
                      data-testid={
                        item.kind === "overstay"
                          ? `overstay-row-${item.id}`
                          : `dash-perm-${item.id}`
                      }
                    >
                      <TableCell>
                        <div className="text-[13px] font-semibold text-slate-900">
                          {item.studentName}
                        </div>
                        {item.roomNumber && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {t("room")}{" "}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {item.roomNumber}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-[13px] text-slate-600">
                        <span>{t(item.permissionType) || item.permissionType}</span>
                        {item.destination && (
                          <span className="text-slate-400"> · {item.destination}</span>
                        )}
                        {item.kind === "pending" && (
                          <span className="text-slate-400">
                            {" "}
                            ·{" "}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {item.startDate}
                              {item.endDate ? ` – ${item.endDate}` : ""}
                            </span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.kind === "overstay" ? (
                          <StatusBadge
                            status="overstay"
                            label={`${t("overstay_badge")} +${item.daysOverdue}d`}
                            className="tabular-nums"
                          />
                        ) : departsSoon ? (
                          <StatusBadge tone="warning" label={t("dash_departs_soon")} />
                        ) : (
                          <StatusBadge status="pending" />
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 tabular-nums">
                        {item.kind === "overstay"
                          ? t("dash_overdue")
                          : formatRelativeTime(item.createdAt, t)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          {item.kind === "overstay" ? (
                            <>
                              {item.phone && (
                                <Button
                                  asChild
                                  variant="pillSecondary"
                                  size="sm"
                                  className="gap-1.5"
                                >
                                  <a href={`tel:${item.phone}`}>
                                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                                    <span>{t("dash_call")}</span>
                                  </a>
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="secondary"
                                shape="pill"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void resolveOverstay(item.id)}
                                className="gap-1.5 font-semibold"
                              >
                                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                <span>{t("dash_resolve")}</span>
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button asChild variant="pillSecondary" size="sm">
                                <Link href="/permissions">{t("review")}</Link>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                shape="pill"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void approvePermission(item.id)}
                                className="gap-1.5 font-semibold"
                              >
                                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                <span>{t("approve")}</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}

              {/* TAB 2: DOCUMENTS */}
              {activeTab === "documents" &&
                filteredDocs.slice(0, 8).map((doc) => {
                  const isBusy = busyId === doc.id;
                  const docTitle =
                    lang === "ar" && doc.document_name_ar
                      ? doc.document_name_ar
                      : doc.document_name_en;
                  const isPending = doc.status === "PENDING";
                  return (
                    <TableRow key={doc.id} data-testid={`dash-doc-${doc.id}`}>
                      <TableCell>
                        <div className="text-[13px] font-semibold text-slate-900">
                          {doc.user_name}
                        </div>
                        {doc.room_number && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {t("room")}{" "}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {doc.room_number}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-[13px] text-slate-600">
                        <span className="font-medium text-slate-700">{docTitle}</span>
                        {doc.notes && (
                          <span className="text-slate-400"> · {doc.notes.slice(0, 60)}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={doc.status} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 tabular-nums">
                        {formatRelativeTime(doc.updated_at || doc.created_at, t)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="pillSecondary" size="sm">
                            <Link href="/documents">{t("review")}</Link>
                          </Button>
                          {isPending && (
                            <Button
                              type="button"
                              variant="secondary"
                              shape="pill"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void approveDocumentRequest(doc.id)}
                              className="gap-1.5 font-semibold"
                            >
                              {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              <span>{t("approve")}</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}

              {/* TAB 3: COMPLAINTS */}
              {activeTab === "complaints" &&
                filteredComplaints.slice(0, 8).map((c) => {
                  const isBusy = busyId === c.id;
                  return (
                    <TableRow key={c.id} data-testid={`dash-complaint-${c.id}`}>
                      <TableCell>
                        <div className="text-[13px] font-semibold text-slate-900">
                          {c.user_name}
                        </div>
                        {c.room_number && (
                          <div className="mt-0.5 text-xs text-slate-500">
                            {t("room")}{" "}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {c.room_number}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-[13px] text-slate-600">
                        <span className="font-medium text-slate-700">{c.title}</span>
                        <span className="text-slate-400">
                          {" "}
                          · {c.category_name} ·{" "}
                          <span dir="ltr" className="inline-block tabular-nums">
                            {c.ticket_number}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={c.priority} />
                          <StatusBadge status={c.status} />
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 tabular-nums">
                        {formatRelativeTime(c.updated_at || c.created_at, t)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="pillSecondary" size="sm">
                            <Link href="/complaints">{t("review")}</Link>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            shape="pill"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void resolveComplaint(c.id)}
                            className="gap-1.5 font-semibold"
                          >
                            {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>{t("dash_resolve")}</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}

              {/* TAB 4: IQOMAH EXPIRING <= 60 DAYS */}
              {activeTab === "iqomah" &&
                filteredIqomah.slice(0, 8).map((s) => {
                  const expired = s.days_left < 0;
                  const urgent = s.days_left <= 14;
                  return (
                    <TableRow key={s.id} data-testid={`expiring-row-${s.id}`}>
                      <TableCell>
                        <div className="text-[13px] font-semibold text-slate-900">
                          {s.full_name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {s.room_number ? (
                            <>
                              {t("room")}{" "}
                              <span dir="ltr" className="inline-block tabular-nums">
                                {s.room_number}
                              </span>
                            </>
                          ) : (
                            getCountryLabel(s.nationality, lang)
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-[13px] text-slate-600">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {s.iqomah_number || "—"}
                        </span>
                        {s.nationality && (
                          <span className="text-slate-400">
                            {" "}
                            · {getCountryLabel(s.nationality, lang)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={expired ? "destructive" : urgent ? "warning" : "neutral"}
                          label={
                            expired
                              ? `${t("dash_expired")} (${Math.abs(s.days_left)}d)`
                              : `${s.days_left} ${t("days_left")}`
                          }
                          className="tabular-nums"
                        />
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {s.iqomah_expiry}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          {s.phone && (
                            <Button asChild variant="pillSecondary" size="sm" className="gap-1.5">
                              <a href={`tel:${s.phone}`}>
                                <Phone className="h-3.5 w-3.5 text-slate-400" />
                                <span>{t("dash_call")}</span>
                              </a>
                            </Button>
                          )}
                          <Button
                            asChild
                            variant="secondary"
                            shape="pill"
                            size="sm"
                            className="font-semibold"
                          >
                            <Link href="/students">{t("review")}</Link>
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

      {/* Subtle footer link to full page */}
      {!isEmpty && (
        <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
          <Link
            href={activeTabMeta.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition-colors hover:text-primary"
          >
            <span>
              {t("dash_view_all")} · {activeTabMeta.label}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 rtl-flip" />
          </Link>
        </div>
      )}
    </section>
  );
}
