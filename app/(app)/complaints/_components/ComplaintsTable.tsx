"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { MessageSquareWarning, MapPin, UserCheck, MessageSquare } from "lucide-react";
import { ComplaintStatus } from "../_lib/types";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

export function ComplaintsTable({ state }: { state: ComplaintsPageState }) {
  const { filteredRows, t, isStaff, viewMode, openTicketDetail, lang } = state;
  const locale = DATE_LOCALE[lang] ?? "en-US";

  if (filteredRows.length === 0) {
    return <EmptyState icon={MessageSquareWarning} title={t("no_tickets_found")} />;
  }

  if (isStaff && viewMode === "kanban") {
    return (
      /* Kanban Board View */
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(["PENDING", "ASSIGNED", "IN_PROGRESS", "RESOLVED"] as ComplaintStatus[]).map(
          (colStatus) => {
            const colTickets = filteredRows.filter((r) => r.status === colStatus);
            return (
              <div
                key={colStatus}
                className="space-y-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-3"
              >
                <div className="flex items-center justify-between px-1">
                  <StatusBadge status={colStatus} />
                  <span
                    dir="ltr"
                    className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums"
                  >
                    {colTickets.length}
                  </span>
                </div>

                <div className="max-h-[70vh] space-y-2.5 overflow-y-auto pe-1">
                  {colTickets.map((ticket) => (
                    <Card
                      key={ticket.id}
                      onClick={() => openTicketDetail(ticket)}
                      className="cursor-pointer rounded-2xl p-3.5 transition-all hover:border-primary/40 hover:shadow-card"
                      data-testid={`kanban-card-${ticket.id}`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-[11px] font-bold text-primary tabular-nums"
                        >
                          {ticket.ticket_number}
                        </span>
                        <StatusBadge
                          status={ticket.priority}
                          className={ticket.priority === "URGENT" ? "animate-pulse" : undefined}
                        />
                      </div>
                      <h4 className="line-clamp-1 text-xs font-semibold text-slate-900">
                        {ticket.title}
                      </h4>
                      {ticket.location_details && (
                        <div className="mt-1 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{ticket.location_details}</span>
                        </div>
                      )}
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                        <span className="max-w-[140px] truncate font-medium">
                          {ticket.student_name}
                        </span>
                        {(ticket.messages_count || 0) > 0 && (
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 text-primary tabular-nums"
                          >
                            <MessageSquare className="h-3 w-3" />
                            {ticket.messages_count}
                          </span>
                        )}
                      </div>
                    </Card>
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
    );
  }

  return (
    <>
      {/* Mobile Stacked Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filteredRows.map((r) => (
          <Card
            key={r.id}
            onClick={() => openTicketDetail(r)}
            className="cursor-pointer p-4 transition-all hover:border-primary/30"
            data-testid={`complaint-card-${r.id}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span dir="ltr" className="font-mono text-xs font-bold text-primary tabular-nums">
                {r.ticket_number}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge
                  status={r.priority}
                  className={r.priority === "URGENT" ? "animate-pulse" : undefined}
                />
                <StatusBadge status={r.status} />
              </div>
            </div>

            <h3 className="mt-2 text-sm font-semibold text-slate-900">{r.title}</h3>

            {r.location_details && (
              <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{r.location_details}</span>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              {r.category_name && <span>{r.category_name}</span>}
              {isStaff && (
                <span className="font-medium text-slate-800">· {r.student_name}</span>
              )}
              {isStaff && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  {r.assigned_to_name ? (
                    <>
                      <UserCheck className="h-3 w-3 text-primary" />
                      <span className="text-slate-700">{r.assigned_to_name}</span>
                    </>
                  ) : (
                    <span className="italic text-slate-400">{t("unassigned")}</span>
                  )}
                </span>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <span dir="ltr" className="text-xs text-muted-foreground tabular-nums">
                {new Date(r.created_at).toLocaleDateString(locale, {
                  month: "numeric",
                  day: "numeric",
                })}
              </span>
              <Button
                size="sm"
                variant="pillSecondary"
                onClick={(e) => {
                  e.stopPropagation();
                  openTicketDetail(r);
                }}
              >
                {t("view")}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Desktop Table View (>= md) */}
      <Card className="hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-32">{t("ticket_number")}</TableHead>
              <TableHead>{t("title")}</TableHead>
              <TableHead>{t("complaint_category")}</TableHead>
              <TableHead className="w-28">{t("priority")}</TableHead>
              <TableHead className="w-28">{t("status")}</TableHead>
              {isStaff && <TableHead>{t("student")}</TableHead>}
              {isStaff && <TableHead>{t("assigned_to")}</TableHead>}
              <TableHead className="w-28">{t("complaints_date_col")}</TableHead>
              <TableHead className="w-20 text-end">{t("complaints_action_col")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((r) => (
              <TableRow
                key={r.id}
                onClick={() => openTicketDetail(r)}
                className="cursor-pointer"
                data-testid={`complaint-row-${r.id}`}
              >
                <TableCell>
                  <span
                    dir="ltr"
                    className="inline-block font-mono text-xs font-bold text-primary tabular-nums"
                  >
                    {r.ticket_number}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="font-semibold leading-tight text-slate-900">{r.title}</div>
                  {r.location_details && (
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                      <span>{r.location_details}</span>
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-slate-700">{r.category_name}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={r.priority}
                    className={r.priority === "URGENT" ? "animate-pulse" : undefined}
                  />
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} />
                </TableCell>
                {isStaff && (
                  <TableCell className="font-medium text-slate-800">{r.student_name}</TableCell>
                )}
                {isStaff && (
                  <TableCell className="text-muted-foreground">
                    {r.assigned_to_name ? (
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <UserCheck className="h-3 w-3 text-primary" />
                        <span>{r.assigned_to_name}</span>
                      </span>
                    ) : (
                      <span className="italic text-slate-400">{t("unassigned")}</span>
                    )}
                  </TableCell>
                )}
                <TableCell>
                  <span dir="ltr" className="inline-block text-xs text-muted-foreground tabular-nums">
                    {new Date(r.created_at).toLocaleDateString(locale, {
                      month: "numeric",
                      day: "numeric",
                    })}
                  </span>
                </TableCell>
                <TableCell className="text-end">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      openTicketDetail(r);
                    }}
                    className="text-xs text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    {t("view")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
