"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageSquareWarning, MapPin, UserCheck, MessageSquare } from "lucide-react";
import { ComplaintStatus } from "../_lib/types";
import { PriorityBadge } from "./PriorityBadge";
import { StatusBadge } from "./StatusBadge";
import { ComplaintsPageState } from "../_lib/useComplaintsPage";

export function ComplaintsTable({ state }: { state: ComplaintsPageState }) {
  const { filteredRows, t, isStaff, viewMode, openTicketDetail, lang } = state;
  return (
    <>
      {filteredRows.length === 0 ? (
        <Card className="p-12 border-slate-200 text-center text-muted-foreground border-dashed">
          <MessageSquareWarning className="h-8 w-8 mx-auto mb-2 opacity-50" />
          {t("no_tickets_found")}
        </Card>
      ) : isStaff && viewMode === "kanban" ? (
        /* Kanban Board View */
        <div className="grid gap-4 md:grid-cols-4 overflow-x-auto pb-4">
          {(["PENDING", "ASSIGNED", "IN_PROGRESS", "RESOLVED"] as ComplaintStatus[]).map(
            (colStatus) => {
              const colTickets = filteredRows.filter((r) => r.status === colStatus);
              return (
                <div
                  key={colStatus}
                  className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/80 space-y-3 min-w-[260px]"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="font-semibold text-xs text-slate-800 flex items-center gap-1.5">
                      <StatusBadge status={colStatus} t={t} />
                    </span>
                    <span className="text-xs text-muted-foreground font-mono bg-white px-2 py-0.5 rounded-full border border-slate-200">
                      {colTickets.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[70vh] overflow-y-auto pe-1">
                    {colTickets.map((ticket) => (
                      <Card
                        key={ticket.id}
                        onClick={() => openTicketDetail(ticket)}
                        className="p-3.5 hover:border-primary/40 hover:shadow-xs transition-all cursor-pointer bg-white"
                        data-testid={`kanban-card-${ticket.id}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-mono text-[11px] font-bold text-primary">
                            {ticket.ticket_number}
                          </span>
                          <PriorityBadge priority={ticket.priority} t={t} />
                        </div>
                        <h4 className="font-semibold text-xs text-slate-900 line-clamp-1">
                          {ticket.title}
                        </h4>
                        {ticket.location_details && (
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1 truncate">
                            <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                            <span>{ticket.location_details}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
                          <span className="truncate max-w-[120px] font-medium">
                            {ticket.student_name}
                          </span>
                          {(ticket.messages_count || 0) > 0 && (
                            <span className="flex items-center gap-1 text-primary">
                              <MessageSquare className="h-3 w-3" />
                              {ticket.messages_count}
                            </span>
                          )}
                        </div>
                      </Card>
                    ))}
                    {colTickets.length === 0 && (
                      <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg bg-white/50">
                        {lang === "ar" ? "لا توجد تذاكر" : "No tickets"}
                      </div>
                    )}
                  </div>
                </div>
              );
            },
          )}
        </div>
      ) : (
        /* Table View */
        <Card className="border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50/80 border-b text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3 text-start w-32">{t("ticket_number")}</th>
                  <th className="px-4 py-3 text-start">{t("title")}</th>
                  <th className="px-4 py-3 text-start">{t("complaint_category")}</th>
                  <th className="px-4 py-3 text-start w-28">{t("priority")}</th>
                  <th className="px-4 py-3 text-start w-28">{t("status")}</th>
                  {isStaff && (
                    <th className="px-4 py-3 text-start">{lang === "ar" ? "الطالب" : "Student"}</th>
                  )}
                  {isStaff && <th className="px-4 py-3 text-start">{t("assigned_to")}</th>}
                  <th className="px-4 py-3 text-start w-28">
                    {lang === "ar" ? "التاريخ" : "Date"}
                  </th>
                  <th className="px-4 py-3 text-end w-20">
                    {lang === "ar" ? "الإجراء" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openTicketDetail(r)}
                    className="hover:bg-slate-50/70 cursor-pointer transition-colors"
                    data-testid={`complaint-row-${r.id}`}
                  >
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      {r.ticket_number}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 leading-tight">{r.title}</div>
                      {r.location_details && (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span>{r.location_details}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.category_name}</td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={r.priority} t={t} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} t={t} />
                    </td>
                    {isStaff && (
                      <td className="px-4 py-3 font-medium text-slate-800">{r.student_name}</td>
                    )}
                    {isStaff && (
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.assigned_to_name ? (
                          <span className="flex items-center gap-1 text-slate-700 font-medium">
                            <UserCheck className="h-3 w-3 text-indigo-600" />
                            {r.assigned_to_name}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">{t("unassigned")}</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">
                      {new Date(r.created_at).toLocaleDateString(
                        lang === "ar" ? "ar-SA" : "en-US",
                        {
                          month: "numeric",
                          day: "numeric",
                        },
                      )}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTicketDetail(r);
                        }}
                        className="h-7 text-xs text-primary hover:text-primary hover:bg-primary/10"
                      >
                        {lang === "ar" ? "عرض" : "View"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
