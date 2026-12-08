"use client";

import { useMemo } from "react";
import { AlertTriangle, CalendarDays, Search } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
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
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import type { ComplianceDirectoryItemDto } from "@/lib/server/transport-analytics";
import type { ComplianceFilter } from "../_lib/useTransportPage";

interface StudentComplianceTabProps {
  directory: ComplianceDirectoryItemDto[];
  filter: ComplianceFilter;
  onFilterChange: (next: ComplianceFilter) => void;
  search: string;
  onSearchChange: (next: string) => void;
  onInspectStudent: (studentId: string) => void;
}

const FILTER_CHIPS: Array<{ id: ComplianceFilter; labelKey: string }> = [
  { id: "all", labelKey: "all" },
  { id: "submitted", labelKey: "trans_filter_submitted" },
  { id: "missing", labelKey: "trans_filter_missing" },
  { id: "bus_riders", labelKey: "trans_filter_bus_riders" },
  { id: "self_transport", labelKey: "trans_filter_self_transport" },
  { id: "long_gap", labelKey: "trans_filter_long_gap" },
];

export function StudentComplianceTab({
  directory,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  onInspectStudent,
}: StudentComplianceTabProps) {
  const { t, lang } = useI18n();

  const counts = useMemo(
    () => ({
      all: directory.length,
      submitted: directory.filter((s) => s.submitted).length,
      missing: directory.filter((s) => !s.submitted).length,
      bus_riders: directory.filter((s) => s.dayStatus === "BUS_RIDER").length,
      self_transport: directory.filter((s) => s.needsTransport === false).length,
      long_gap: directory.filter((s) => s.hasLongGap).length,
    }),
    [directory],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory.filter((s) => {
      if (filter === "submitted" && !s.submitted) return false;
      if (filter === "missing" && s.submitted) return false;
      if (filter === "bus_riders" && s.dayStatus !== "BUS_RIDER") return false;
      if (filter === "self_transport" && s.needsTransport !== false) return false;
      if (filter === "long_gap" && !s.hasLongGap) return false;

      if (q) {
        const hay = [s.name, s.arabicName, s.universityId, s.roomNumber, s.programEn, s.programAr]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [directory, filter, search]);

  const statusMeta = (item: ComplianceDirectoryItemDto) => {
    if (!item.submitted) {
      return { tone: "destructive" as const, label: t("trans_status_missing") };
    }
    if (item.dayStatus === "APPROVED_LEAVE") {
      return { tone: "warning" as const, label: t("trans_status_on_leave") };
    }
    if (item.dayStatus === "BUS_RIDER") {
      return { tone: "success" as const, label: t("trans_status_bus_rider") };
    }
    if (item.dayStatus === "SELF_TRANSPORT") {
      return { tone: "neutral" as const, label: t("sched_transport_off") };
    }
    return { tone: "info" as const, label: t("trans_status_day_off") };
  };

  return (
    <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4">
      {/* Search + Filter Chips */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("trans_search_students_placeholder")}
            className="h-9 rounded-full bg-slate-100/80 border-transparent ps-9 text-sm focus-visible:bg-white focus-visible:border-slate-200"
            data-testid="compliance-search-input"
          />
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          {FILTER_CHIPS.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onFilterChange(chip.id)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-white font-semibold shadow-control"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900",
                )}
                data-testid={`compliance-filter-${chip.id}`}
              >
                <span>{t(chip.labelKey)}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-white text-slate-600",
                  )}
                >
                  {counts[chip.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          compact
          title={t("trans_compliance_empty_title")}
          description={t("trans_compliance_empty_desc")}
        />
      ) : (
        <>
          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((item) => {
              const displayName = lang === "ar" && item.arabicName ? item.arabicName : item.name;
              const badge = statusMeta(item);
              return (
                <div
                  key={item.studentId}
                  className="rounded-2xl border border-border-subtle bg-slate-50/50 p-3.5 space-y-2 text-start"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        <span dir="ltr" className="inline-block font-mono">
                          {item.universityId ?? "—"}
                        </span>
                        {item.roomNumber ? ` · ${t("room")} ${item.roomNumber}` : ""}
                      </p>
                    </div>
                    <StatusBadge tone={badge.tone} label={badge.label} dot />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      {item.earliestStartTime && item.latestEndTime ? (
                        <span dir="ltr" className="font-semibold text-slate-800">
                          {item.earliestStartTime}–{item.latestEndTime}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                      {item.totalCredits != null && (
                        <span>
                          · {item.totalCredits} {t("sched_credits_unit")}
                        </span>
                      )}
                      {item.hasLongGap && (
                        <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                          <AlertTriangle className="h-3 w-3" />
                          {t("trans_long_gap_short")}
                        </span>
                      )}
                    </div>

                    {item.submitted && (
                      <Button
                        type="button"
                        size="sm"
                        variant="pillSecondary"
                        onClick={() => onInspectStudent(item.studentId)}
                        className="h-8 px-3 text-xs gap-1"
                      >
                        <CalendarDays className="h-3.5 w-3.5 text-primary" />
                        <span>{t("trans_inspect_schedule")}</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">{t("student")}</TableHead>
                  <TableHead className="text-start">{t("room")}</TableHead>
                  <TableHead className="text-start">{t("status")}</TableHead>
                  <TableHead className="text-start">{t("trans_col_transport")}</TableHead>
                  <TableHead className="text-start">{t("sched_kpi_credits")}</TableHead>
                  <TableHead className="text-start">{t("trans_col_day_hours")}</TableHead>
                  <TableHead className="text-end">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => {
                  const displayName =
                    lang === "ar" && item.arabicName ? item.arabicName : item.name;
                  const badge = statusMeta(item);

                  return (
                    <TableRow key={item.studentId}>
                      <TableCell>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{displayName}</div>
                          <div dir="ltr" className="text-xs font-mono text-slate-500 tabular-nums">
                            {item.universityId ?? "—"}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span dir="ltr" className="font-mono text-xs tabular-nums">
                          {item.roomNumber || "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge tone={badge.tone} label={badge.label} dot />
                          {item.overriddenByCampus && (
                            <StatusBadge
                              tone="warning"
                              label={t("trans_overridden_by_campus_badge")}
                              className="text-[10px] py-0 px-1.5"
                            />
                          )}
                          {item.classExceptionsCount > 0 && (
                            <StatusBadge
                              tone="info"
                              label={`${item.classExceptionsCount} ${t("trans_class_ex_badge")}`}
                              className="text-[10px] py-0 px-1.5"
                            />
                          )}
                          {item.hasLongGap && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/80">
                              <AlertTriangle className="h-3 w-3" />
                              {t("trans_long_gap_short")}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {item.needsTransport === null
                          ? "—"
                          : item.needsTransport
                            ? t("sched_transport_on")
                            : t("sched_transport_off")}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {item.totalCredits != null ? item.totalCredits : "—"}
                      </TableCell>
                      <TableCell>
                        {item.earliestStartTime && item.latestEndTime ? (
                          <div className="space-y-0.5">
                            <span dir="ltr" className="text-xs font-semibold text-slate-800 tabular-nums">
                              {item.earliestStartTime}–{item.latestEndTime}
                            </span>
                            {item.returnWaveLabel && (
                              <div dir="ltr" className="text-[11px] text-slate-500 tabular-nums">
                                → {item.returnWaveLabel}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-end">
                        {item.submitted ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="pillSecondary"
                            onClick={() => onInspectStudent(item.studentId)}
                            className="h-8 px-3 text-xs gap-1"
                          >
                            <CalendarDays className="h-3.5 w-3.5 text-primary" />
                            <span>{t("trans_inspect_schedule")}</span>
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
