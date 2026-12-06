"use client";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CheckCircle2, Loader2, MapPin, Trash2 } from "lucide-react";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

export function TicketDetailHeader({ state }: { state: TicketDetailModalState }) {
  const { ticket, t, lang, isStaff, isAdmin, markResolved, updatingTicket, setConfirmDeleteOpen } =
    state;
  const canMarkResolved =
    ticket.status !== "RESOLVED" && (isStaff || ticket.status !== "REJECTED");
  const locale = DATE_LOCALE[lang] ?? "en-US";

  return (
    <DialogHeader>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 pe-6">
        <div className="min-w-0 flex-1 text-start">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span
              dir="ltr"
              className="inline-block rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-primary tabular-nums"
            >
              {ticket.ticket_number}
            </span>
            <StatusBadge
              status={ticket.priority}
              className={ticket.priority === "URGENT" ? "animate-pulse" : undefined}
            />
            <StatusBadge status={ticket.status} />
          </div>
          <DialogTitle className="text-lg text-slate-900">{ticket.title}</DialogTitle>
          <DialogDescription asChild>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {ticket.category_name && <span>{ticket.category_name}</span>}
              {ticket.category_name && <span>·</span>}
              <span dir="ltr" className="tabular-nums">
                {new Date(ticket.created_at).toLocaleString(locale)}
              </span>
              {ticket.location_details && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    <span>{ticket.location_details}</span>
                  </span>
                </>
              )}
            </div>
          </DialogDescription>
        </div>

        {/* Header Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canMarkResolved && (
            <Button
              size="sm"
              onClick={markResolved}
              disabled={updatingTicket}
              className="gap-1.5 bg-emerald-600 text-white shadow-control hover:bg-emerald-700"
            >
              {updatingTicket ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{t("mark_as_resolved")}</span>
            </Button>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="pillSecondary"
              onClick={() => setConfirmDeleteOpen(true)}
              className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              data-testid="delete-ticket-btn"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t("delete")}</span>
            </Button>
          )}
        </div>
      </div>
    </DialogHeader>
  );
}
