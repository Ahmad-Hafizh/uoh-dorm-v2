"use client";

import { DialogSheetGrabber } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, CheckCircle2, Home, Loader2, MessageSquare, Tag, Trash2 } from "lucide-react";
import { ComplaintPriority, ComplaintStatus } from "../_lib/types";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";
import { TicketDetailHeader } from "./TicketDetailHeader";
import { TicketAttachments } from "./TicketAttachments";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

const STATUS_DOT_COLOR: Record<ComplaintStatus, string> = {
  PENDING: "bg-primary",
  ASSIGNED: "bg-sky-600",
  IN_PROGRESS: "bg-amber-500",
  RESOLVED: "bg-emerald-600",
  REJECTED: "bg-rose-600",
};

const PRIORITY_DOT_COLOR: Record<ComplaintPriority, string> = {
  LOW: "bg-slate-400",
  MEDIUM: "bg-primary",
  HIGH: "bg-amber-500",
  URGENT: "bg-rose-600",
};

export function TicketStatusPanel({
  state,
  mobileHidden = false,
  onOpenChat,
}: {
  state: TicketDetailModalState;
  mobileHidden?: boolean;
  onOpenChat?: () => void;
}) {
  const {
    ticket,
    lang,
    isStaff,
    canManageComplaints,
    isAdmin,
    isSelfTicket,
    t,
    statusVal,
    setStatusVal,
    updateTicketMeta,
    updatingTicket,
    priorityVal,
    setPriorityVal,
    assignedVal,
    setAssignedVal,
    staffList,
    markResolved,
    setConfirmDeleteOpen,
  } = state;

  const canMarkResolved =
    ticket.status !== "RESOLVED" &&
    (isStaff ? canManageComplaints && !isSelfTicket : ticket.status !== "REJECTED");
  const roomDisplay = ticket.location_details?.trim() || ticket.student_room?.trim();
  const initial = (ticket.student_name?.trim()[0] || "?").toUpperCase();
  const messageCount = ticket.messages?.length ?? ticket.messages_count ?? 0;
  const locale = DATE_LOCALE[lang] ?? "en-US";

  const formattedDate = new Date(ticket.created_at).toLocaleString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <aside
      className={`order-1 flex-col overflow-y-auto bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 lg:order-2 lg:flex lg:h-full lg:border-s lg:border-border lg:bg-[#FAFBFD] ${
        mobileHidden ? "hidden" : "flex"
      }`}
    >
      {/* Mobile Bottom Sheet Interactive Grabber */}
      <DialogSheetGrabber className="mb-1" />

      {/* 1. Stacked Ticket # / Title Header + Borderless Close X */}
      <TicketDetailHeader state={state} />

      {/* 2. Stacked Metadata Cards: Student -> Description -> Category -> Date */}
      <div className="mt-4 space-y-2.5">
        {isStaff ? (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-white p-4 sm:p-3.5 shadow-control">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-bold text-primary">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate type-body font-semibold text-slate-900">
                {ticket.student_name}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 type-meta text-slate-500">
                {roomDisplay && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Home className="h-3.5 w-3.5 text-slate-400" />
                    <span>
                      {t("room")} {roomDisplay}
                    </span>
                  </span>
                )}
                {roomDisplay && ticket.student_email && <span>·</span>}
                {ticket.student_email && (
                  <span dir="ltr" className="truncate">
                    {ticket.student_email}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          roomDisplay && (
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-3 sm:py-2.5 type-label font-semibold text-slate-700 shadow-control">
              <Home className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500" />
              <span className="tabular-nums">
                {t("room")} {roomDisplay}
              </span>
            </div>
          )
        )}

        {/* Description & Attachments */}
        <TicketAttachments state={state} />

        {/* Category Row */}
        {ticket.category_name && (
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-3 sm:py-2.5 type-label font-semibold text-slate-700 shadow-control">
            <Tag className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">{ticket.category_name}</span>
          </div>
        )}

        {/* Date Row */}
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-3 sm:py-2.5 type-label font-semibold text-slate-700 shadow-control">
          <Calendar className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500" />
          <span dir={lang === "ar" ? "rtl" : "ltr"} className="tabular-nums">
            {formattedDate}
          </span>
        </div>
      </div>

      {/* 3. Staff Triage Controls: Side-by-Side Status & Priority + Full-Width Assigned Staff */}
      {canManageComplaints && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="type-label font-semibold text-slate-600">{t("status")}</Label>
              <Select
                value={statusVal}
                onValueChange={(v) => {
                  setStatusVal(v as ComplaintStatus);
                  void updateTicketMeta({ status: v as ComplaintStatus });
                }}
                disabled={updatingTicket || isSelfTicket}
              >
                <SelectTrigger className="bg-white shadow-control">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_COLOR[statusVal]}`}
                    />
                    <span className="truncate">
                      <SelectValue />
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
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
                value={priorityVal}
                onValueChange={(v) => {
                  setPriorityVal(v as ComplaintPriority);
                  void updateTicketMeta({ priority: v as ComplaintPriority });
                }}
                disabled={updatingTicket || isSelfTicket}
              >
                <SelectTrigger className="bg-white shadow-control">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT_COLOR[priorityVal]}`}
                    />
                    <span className="truncate">
                      <SelectValue />
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  <SelectItem value="LOW">{t("priority_low")}</SelectItem>
                  <SelectItem value="MEDIUM">{t("priority_medium")}</SelectItem>
                  <SelectItem value="HIGH">{t("priority_high")}</SelectItem>
                  <SelectItem value="URGENT">{t("priority_urgent")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="type-label font-semibold text-slate-600">{t("assigned_to")}</Label>
              <Select
                value={assignedVal}
                onValueChange={(v) => {
                  setAssignedVal(v);
                  void updateTicketMeta({ assigned_to_id: v === "UNASSIGNED" ? null : v });
                }}
                disabled={updatingTicket || isSelfTicket}
              >
              <SelectTrigger className="bg-white shadow-control">
                <SelectValue placeholder={t("unassigned")} />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="UNASSIGNED">{t("unassigned")}</SelectItem>
                {staffList.map((st) => (
                  <SelectItem key={st.id} value={st.id}>
                    {st.name} ({st.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* 4. Compact Action Footer: [Chat | Delete] paired row above full-width Mark as Resolved */}
      {(onOpenChat || canMarkResolved || isAdmin) && (
        <div className="mt-5 lg:mt-auto space-y-2.5 border-t border-slate-100 pt-4">
          {(onOpenChat || isAdmin) && (
            <div
              className={`grid gap-2.5 ${
                onOpenChat && isAdmin ? "grid-cols-2 lg:grid-cols-1" : "grid-cols-1"
              }`}
            >
              {onOpenChat && (
                <button
                  type="button"
                  onClick={onOpenChat}
                  data-testid="mobile-open-chat-btn"
                  className="inline-flex lg:hidden min-h-10 w-full items-center justify-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 type-action font-semibold text-primary transition-colors hover:bg-blue-100"
                >
                  <MessageSquare className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span>{t("complaints_chat")}</span>
                  {messageCount > 0 && (
                    <span
                      dir="ltr"
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-primary tabular-nums"
                    >
                      {messageCount}
                    </span>
                  )}
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  data-testid="delete-ticket-btn"
                  className="inline-flex min-h-10 sm:h-9 w-full items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 type-action font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span>{t("delete")}</span>
                </button>
              )}
            </div>
          )}

          {canMarkResolved && (
            <button
              type="button"
              onClick={() => void markResolved()}
              disabled={updatingTicket}
              data-testid="mark-resolved-btn"
              className="inline-flex min-h-11 sm:min-h-10 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 type-action font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              {updatingTicket ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>{t("mark_as_resolved")}</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
