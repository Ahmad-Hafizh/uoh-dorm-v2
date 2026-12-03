import axios from "axios";
import { useEffect, useState } from "react";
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
  onDeleted,
}: {
  ticket: Complaint;
  staffList: StaffUser[];
  onClose(): void;
  onRefresh(updated?: Complaint): void | Promise<void>;
  onDeleted?: () => void | Promise<void>;
}) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const isAdmin = !!user && user.role === "admin";
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingTicket, setDeletingTicket] = useState(false);
  const [message, setMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Status & Assignment quick changes
  const [statusVal, setStatusVal] = useState<ComplaintStatus>(ticket.status);
  const [priorityVal, setPriorityVal] = useState<ComplaintPriority>(ticket.priority);
  const [assignedVal, setAssignedVal] = useState<string>(ticket.assigned_to_id || "UNASSIGNED");
  const [updatingTicket, setUpdatingTicket] = useState(false);
  useEffect(() => {
    setStatusVal(ticket.status);
    setPriorityVal(ticket.priority);
    setAssignedVal(ticket.assigned_to_id || "UNASSIGNED");
  }, [ticket.status, ticket.priority, ticket.assigned_to_id]);
  const updateTicketMeta = async (
    patch: Partial<{
      status: ComplaintStatus;
      priority: ComplaintPriority;
      assigned_to_id: string | null;
    }>,
  ) => {
    setUpdatingTicket(true);
    try {
      const { data } = await api.patch<Complaint>(`/complaints/${ticket.id}`, patch);
      toast.success(t("ticket_updated"));
      await onRefresh(data);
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
      await onRefresh();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSending(false);
    }
  };
  const markResolved = async () => {
    setUpdatingTicket(true);
    try {
      const { data } = await api.patch<Complaint>(`/complaints/${ticket.id}`, {
        status: "RESOLVED",
      });
      toast.success(t("status_resolved") + " ✓");
      await onRefresh(data);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setUpdatingTicket(false);
    }
  };

  const deleteTicket = async () => {
    setDeletingTicket(true);
    try {
      await api.delete(`/complaints/${ticket.id}`);
      toast.success(t("ticket_deleted_success"));
      setConfirmDeleteOpen(false);
      onClose();
      await onDeleted?.();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setDeletingTicket(false);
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
    isAdmin,
    confirmDeleteOpen,
    setConfirmDeleteOpen,
    deletingTicket,
    deleteTicket,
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
