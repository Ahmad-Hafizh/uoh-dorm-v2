"use client";

import { DialogClose, DialogSheetGrabber } from "@/components/ui/dialog";
import { Send, Lock, MessageSquare, ExternalLink, RefreshCw, Loader2, X } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { FileViewButton } from "@/components/shared/FilePreview";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketConversation({ state }: { state: TicketDetailModalState }) {
  const {
    t,
    onRefresh,
    ticket,
    user,
    handleSendMessage,
    message,
    setMessage,
    attachment,
    setAttachment,
    isStaff,
    canManageComplaints,
    isSelfTicket,
    isInternalNote,
    setIsInternalNote,
    sending,
  } = state;

  const messageCount = ticket.messages?.length ?? ticket.messages_count ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Mobile Chat Bottom Sheet Interactive Grabber */}
      <DialogSheetGrabber className="mb-1" />

      {/* Conversation Header Row */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="min-w-0 flex-1">
          {/* Desktop Conversation Title */}
          <div className="hidden lg:flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-slate-600" />
            <h4 className="text-base font-bold text-slate-900">{t("complaints_conversation")}</h4>
            <span
              dir="ltr"
              className="inline-flex h-5 min-w-6 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-600 tabular-nums"
            >
              {messageCount}
            </span>
          </div>

          {/* Mobile / Tablet Stacked Ticket # over Issue Title (strictly text-start for RTL/LTR) */}
          <div className="space-y-0.5 text-start lg:hidden">
            <div className="type-section-title font-bold text-slate-900 tabular-nums">
              <span dir="ltr" className="inline-block">
                {ticket.ticket_number}
              </span>
            </div>
            <div className="truncate type-body font-normal text-slate-700">
              {ticket.title}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Desktop Refresh Button (mobile auto-polls silently to keep header calm) */}
          <button
            type="button"
            onClick={() => void onRefresh()}
            aria-label={t("complaints_refresh_messages")}
            title={t("complaints_refresh_messages")}
            className="hidden lg:grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          {/* Mobile Borderless Close X */}
          <DialogClose
            aria-label={t("close")}
            className="grid lg:hidden h-8 w-8 place-items-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            <X className="h-5 w-5 stroke-[2]" />
          </DialogClose>
        </div>
      </div>

      {/* Full-Height Scrollable Message Thread */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto py-4 pe-1">
        {(!ticket.messages || ticket.messages.length === 0) && (
          <div className="flex h-full min-h-[10rem] items-center justify-center text-center text-xs text-slate-500">
            {t("complaints_no_messages")}
          </div>
        )}

        {ticket.messages?.map((msg) => {
          const isMine = Boolean(user && msg.sender_id && msg.sender_id === user.id);
          const isInternal = msg.is_internal_note;
          const senderLabel = msg.sender_name || t("complaints_deleted_user");

          if (isInternal) {
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 sm:px-3.5 sm:py-2.5 type-body ${
                    isMine ? "rounded-ee-sm" : "rounded-es-sm"
                  }`}
                  data-testid={`internal-note-${msg.id}`}
                >
                  <div className="flex items-center justify-between gap-4 type-meta">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                      <Lock className="h-3 w-3 shrink-0 text-amber-700" />
                      <span>{senderLabel}</span>
                    </span>
                    <span dir="ltr" className="text-amber-700/80 tabular-nums">
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap font-medium leading-relaxed text-amber-950">
                    {msg.message}
                  </p>
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-amber-200/80 pt-1.5">
                      {msg.attachments.map((fileId, i) => (
                        <FileViewButton
                          key={fileId + i}
                          fileId={fileId}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 underline"
                        >
                          <ExternalLink className="h-3 w-3 rtl-flip" />
                          <span>{t("complaints_attachment_label")}</span>
                        </FileViewButton>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] space-y-1.5 rounded-2xl px-4 py-3 sm:px-3.5 sm:py-2.5 type-body ${
                  isMine
                    ? "rounded-ee-sm bg-primary text-white"
                    : "rounded-es-sm border border-border bg-slate-50 text-slate-900"
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-4 type-meta ${
                    isMine ? "text-blue-100" : "text-slate-500"
                  }`}
                >
                  <span className={`font-semibold ${isMine ? "text-blue-50" : "text-slate-700"}`}>
                    {senderLabel}
                  </span>
                  <span dir="ltr" className="tabular-nums">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap font-medium leading-relaxed">{msg.message}</p>

                {msg.attachments && msg.attachments.length > 0 && (
                  <div
                    className={`flex flex-wrap items-center gap-2 border-t pt-1.5 ${
                      isMine ? "border-white/20" : "border-slate-200"
                    }`}
                  >
                    {msg.attachments.map((fileId, i) => (
                      <FileViewButton
                        key={fileId + i}
                        fileId={fileId}
                        className={`inline-flex items-center gap-1 text-xs underline ${
                          isMine ? "text-white" : "text-primary"
                        }`}
                      >
                        <ExternalLink className="h-3 w-3 rtl-flip" />
                        <span>{t("complaints_attachment_label")}</span>
                      </FileViewButton>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unified Modern Composer Card */}
      <form
        onSubmit={handleSendMessage}
        className={`mt-2 rounded-2xl border p-3 shadow-control transition-colors ${
          canManageComplaints && !isSelfTicket && isInternalNote
            ? "border-amber-200 bg-amber-50/50"
            : "border-slate-200 bg-white"
        }`}
      >
        {/* Mode Switcher: Public Reply | Internal Note (Staff/Admin with complaints:manage Only, non-self) */}
        {canManageComplaints && !isSelfTicket && (
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label={t("complaints_reply_mode")}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 p-[0.1875rem]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isInternalNote}
                onClick={() => setIsInternalNote(false)}
                data-testid="composer-mode-public"
                className={`inline-flex h-8 sm:h-7 items-center rounded-full px-3.5 sm:px-3 type-action transition-all ${
                  !isInternalNote
                    ? "bg-white font-semibold text-slate-900 shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                {t("complaints_public_reply")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isInternalNote}
                onClick={() => setIsInternalNote(true)}
                data-testid="composer-mode-internal"
                className={`inline-flex h-8 sm:h-7 items-center gap-1.5 rounded-full px-3.5 sm:px-3 type-action transition-all ${
                  isInternalNote
                    ? "bg-amber-100 font-semibold text-amber-900 shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                <Lock className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                <span>{t("internal_note_badge")}</span>
              </button>
            </div>
          </div>
        )}

        {/* Borderless Composer Input */}
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isStaff && isInternalNote
              ? t("complaints_internal_note_placeholder")
              : t("reply_placeholder")
          }
          data-testid="ticket-reply-input"
          className="w-full resize-none bg-transparent px-1 py-0.5 type-control text-slate-800 placeholder:text-slate-500 focus:outline-none"
        />

        {/* Composer Action Footer */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <FileUpload
            variant="pill"
            kind="complaint"
            value={attachment}
            onChange={(id) => setAttachment(id)}
            label={t("complaints_attach_file")}
          />

          <button
            type="submit"
            disabled={sending || !message.trim()}
            data-testid="ticket-send-reply-btn"
            className={`inline-flex h-9 sm:h-8 items-center justify-center gap-1.5 rounded-full px-4 type-action font-semibold text-white transition-colors disabled:opacity-50 ${
              isStaff && isInternalNote
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-primary shadow-primary-cta hover:bg-primary/90"
            }`}
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isStaff && isInternalNote ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Send className="h-3.5 w-3.5 rtl-flip" />
            )}
            <span>{isStaff && isInternalNote ? t("complaints_add_note") : t("send_reply")}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
