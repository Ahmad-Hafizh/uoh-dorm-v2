import axios from "axios";
import { useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { ComplaintStatus, ComplaintPriority, Complaint, StaffUser } from "./types";

export function useTicketDetailModal({
  ticket,
  staffList,
  onClose,
  onRefresh,
}: {
  ticket: Complaint;
  staffList: StaffUser[];
  onClose(): void;
  onRefresh(): void;
}) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const [message, setMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Status & Assignment quick changes
  const [statusVal, setStatusVal] = useState<ComplaintStatus>(ticket.status);
  const [priorityVal, setPriorityVal] = useState<ComplaintPriority>(ticket.priority);
  const [assignedVal, setAssignedVal] = useState<string>(ticket.assigned_to_id || "UNASSIGNED");
  const [updatingTicket, setUpdatingTicket] = useState(false);
  const updateTicketMeta = async (
    patch: Partial<{
      status: ComplaintStatus;
      priority: ComplaintPriority;
      assigned_to_id: string | null;
    }>,
  ) => {
    setUpdatingTicket(true);
    try {
      await api.patch(`/complaints/${ticket.id}`, patch);
      toast.success(t("ticket_updated"));
      onRefresh();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setUpdatingTicket(false);
    }
  };
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      await api.post(`/complaints/${ticket.id}/messages`, {
        message: message.trim(),
        is_internal_note: isInternalNote,
        attachments: attachment ? [attachment] : [],
      });
      setMessage("");
      setAttachment(null);
      setIsInternalNote(false);
      toast.success(t("message_sent"));
      onRefresh();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSending(false);
    }
  };
  const markResolved = async () => {
    try {
      await api.patch(`/complaints/${ticket.id}`, { status: "RESOLVED" });
      toast.success(t("status_resolved") + " ✓");
      onRefresh();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  return {
    ticket,
    staffList,
    onClose,
    onRefresh,
    t,
    lang,
    user,
    isStaff,
    message,
    setMessage,
    isInternalNote,
    setIsInternalNote,
    attachment,
    setAttachment,
    sending,
    setSending,
    statusVal,
    setStatusVal,
    priorityVal,
    setPriorityVal,
    assignedVal,
    setAssignedVal,
    updatingTicket,
    setUpdatingTicket,
    updateTicketMeta,
    handleSendMessage,
    markResolved,
  };
}

export type TicketDetailModalState = ReturnType<typeof useTicketDetailModal>;
