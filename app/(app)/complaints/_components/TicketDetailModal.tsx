"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Complaint, StaffUser } from "../_lib/types";
import { useTicketDetailModal } from "../_lib/useTicketDetailModal";
import { TicketDetailHeader } from "./TicketDetailHeader";
import { TicketStatusPanel } from "./TicketStatusPanel";
import { TicketAttachments } from "./TicketAttachments";
import { TicketConversation } from "./TicketConversation";

/**
 * Ticket Detail View & 2-Way Helpdesk Chat
 */
export function TicketDetailModal({
  ticket,
  staffList,
  onClose,
  onRefresh,
}: {
  ticket: Complaint;
  staffList: StaffUser[];
  onClose(): void;
  onRefresh(updated?: Complaint): void | Promise<void>;
}) {
  const state = useTicketDetailModal({ ticket, staffList, onClose, onRefresh });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <TicketDetailHeader state={state} />

        {/* Staff Controls (Status & Assignment) */}
        <TicketStatusPanel state={state} />

        {/* Ticket Description and Details */}
        <TicketAttachments state={state} />

        {/* Threaded Messages History */}
        <TicketConversation state={state} />
      </DialogContent>
    </Dialog>
  );
}
