"use client";

import { DialogClose, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { ComplaintPriority, ComplaintStatus } from "../_lib/types";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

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

export function TicketDetailHeader({ state }: { state: TicketDetailModalState }) {
  const { ticket, t, isStaff } = state;

  return (
    <DialogHeader className="space-y-2 border-b border-slate-100 pb-3.5 text-start">
      <div className="flex items-start justify-between gap-3">
        {/* Stacked Ticket # over Issue Title (clean on narrow 390px mobile & desktop) */}
        <div className="min-w-0 flex-1 space-y-0.5 text-start">
          <DialogTitle className="type-section-title font-bold text-slate-900 tabular-nums">
            <span dir="ltr" className="inline-block">
              {ticket.ticket_number}
            </span>
          </DialogTitle>
          <DialogDescription className="truncate type-body font-normal text-slate-700">
            {ticket.title}
          </DialogDescription>
        </div>

        <DialogClose
          aria-label={t("close")}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-300"
        >
          <X className="h-5 w-5 stroke-[2]" />
        </DialogClose>
      </div>

      {/* Status & Priority badges for Student view (students don't have triage dropdowns) */}
      {!isStaff && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span
            className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${PRIORITY_BADGE_CLASSES[ticket.priority]}`}
          >
            {ticket.priority === "URGENT" && (
              <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
            )}
            <span>{t(getPriorityLabelKey(ticket.priority))}</span>
          </span>
          <span
            className={`inline-flex h-6 items-center rounded-md px-2.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[ticket.status]}`}
          >
            {t(getStatusLabelKey(ticket.status))}
          </span>
        </div>
      )}
    </DialogHeader>
  );
}
