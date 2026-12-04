"use client";

import { Button } from "@/components/ui/button";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckCircle2, MapPin, Trash2 } from "lucide-react";
import { PriorityBadge } from "./PriorityBadge";
import { StatusBadge } from "./StatusBadge";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketDetailHeader({ state }: { state: TicketDetailModalState }) {
  const { ticket, t, isStaff, isAdmin, markResolved, updatingTicket, setConfirmDeleteOpen } = state;
  const canMarkResolved =
    ticket.status !== "RESOLVED" && (isStaff || ticket.status !== "REJECTED");
  return (
    <DialogHeader>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-mono font-bold text-sm bg-primary/10 text-primary px-2.5 py-0.5 rounded-md">
              {ticket.ticket_number}
            </span>
            <PriorityBadge priority={ticket.priority} t={t} />
            <StatusBadge status={ticket.status} t={t} />
          </div>
          <DialogTitle className="text-lg text-slate-900">{ticket.title}</DialogTitle>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
            <span>{ticket.category_name}</span>
            <span>·</span>
            <span>{new Date(ticket.created_at).toLocaleString()}</span>
            {ticket.location_details && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1 text-slate-700 font-medium">
                  <MapPin className="h-3 w-3 text-slate-400" />
                  {ticket.location_details}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {canMarkResolved && (
            <Button
              size="sm"
              onClick={markResolved}
              disabled={updatingTicket}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t("mark_as_resolved")}
            </Button>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmDeleteOpen(true)}
              className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              data-testid="delete-ticket-btn"
            >
              <Trash2 className="h-4 w-4" />
              {t("delete")}
            </Button>
          )}
        </div>
      </div>
    </DialogHeader>
  );
}
