"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Complaint, StaffUser } from "../_lib/types";
import { useTicketDetailModal } from "../_lib/useTicketDetailModal";
import { TicketStatusPanel } from "./TicketStatusPanel";
import { TicketConversation } from "./TicketConversation";

/**
 * Ticket Detail View & 2-Way Helpdesk Chat (v2.1 Split Helpdesk Modal)
 * - Desktop (lg+): Left = Full Conversation Workspace | Right = All Ticket Info, Description & Triage
 * - Mobile / Tablet (< lg): Separate focused Bottom Sheets ("details" vs "chat") with 1-tap switch
 */
export function TicketDetailModal({
  ticket,
  staffList,
  initialMobileView = "details",
  onClose,
  onRefresh,
  onDeleted,
}: {
  ticket: Complaint;
  staffList: StaffUser[];
  initialMobileView?: "details" | "chat";
  onClose(): void;
  onRefresh(updated?: Complaint): void | Promise<void>;
  onDeleted?: () => void | Promise<void>;
}) {
  const [mobileView, setMobileView] = useState<"details" | "chat">(initialMobileView);
  const state = useTicketDetailModal({ ticket, staffList, onClose, onRefresh, onDeleted });
  const { t, confirmDeleteOpen, setConfirmDeleteOpen, deletingTicket, deleteTicket } = state;

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent
          size="2xl"
          hideCloseButton
          hideGrabber
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="gap-0 overflow-hidden p-0 pb-0 sm:p-0"
          data-testid="ticket-detail-modal"
        >
          <div
            className={`flex max-h-[92dvh] flex-col overflow-hidden lg:grid lg:h-[min(86dvh,44rem)] lg:grid-cols-[minmax(0,1fr)_24rem] ${
              mobileView === "chat" ? "h-[86dvh]" : ""
            }`}
          >
            {/* Left Pane (lg+): Dedicated Conversation & Unified Composer */}
            <div
              className={`min-h-0 min-w-0 flex-1 flex-col bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 lg:order-1 lg:flex lg:overflow-hidden ${
                mobileView === "chat" ? "flex" : "hidden"
              }`}
            >
              <TicketConversation state={state} />
            </div>

            {/* Right Pane (lg+): All Ticket Info (Title, Description, Student, Category, Triage, Actions) */}
            <TicketStatusPanel
              state={state}
              mobileHidden={mobileView === "chat"}
              onOpenChat={() => setMobileView("chat")}
            />
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={t("delete_ticket_confirm_title")}
        description={t("delete_ticket_confirm_desc").replace("{number}", ticket.ticket_number)}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deletingTicket}
        onConfirm={deleteTicket}
      />
    </>
  );
}
