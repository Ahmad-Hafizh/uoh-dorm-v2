"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Send, Lock, MessageSquare, ExternalLink, RefreshCw, Loader2 } from "lucide-react";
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
    isInternalNote,
    setIsInternalNote,
    sending,
  } = state;

  return (
    <div className="space-y-3 pt-3">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          <span>{t("conversation_thread")}</span>
        </h4>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => void onRefresh()}
          aria-label={t("complaints_refresh_messages")}
          title={t("complaints_refresh_messages")}
          className="h-9 w-9 sm:h-8 sm:w-8 text-slate-400 hover:text-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="max-h-[35vh] space-y-3 overflow-y-auto pe-1">
        {(!ticket.messages || ticket.messages.length === 0) && (
          <div className="py-6 text-center text-xs text-muted-foreground">
            {t("complaints_no_messages")}
          </div>
        )}

        {ticket.messages?.map((msg) => {
          const isMine = Boolean(user && msg.sender_id === user.id);
          const isInternal = msg.is_internal_note;

          if (isInternal) {
            return (
              <div
                key={msg.id}
                className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-xs"
                data-testid={`internal-note-${msg.id}`}
              >
                <div className="flex items-center justify-between font-semibold text-amber-800">
                  <span className="flex items-center gap-1">
                    <Lock className="h-3 w-3 text-amber-600" />
                    <span>
                      {t("internal_note_badge")} · {msg.sender_name}
                    </span>
                  </span>
                  <span dir="ltr" className="text-[10px] text-amber-600 tabular-nums">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed text-slate-800">{msg.message}</p>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-amber-200/80 pt-1.5">
                    {msg.attachments.map((fileId, i) => (
                      <FileViewButton
                        key={i}
                        fileId={fileId}
                        className="flex items-center gap-1 text-[11px] text-amber-900 underline"
                      >
                        <ExternalLink className="h-3 w-3 rtl-flip" />
                        <span>{t("complaints_attachment_label")}</span>
                      </FileViewButton>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] space-y-1 rounded-2xl p-3 text-xs ${
                  isMine
                    ? "rounded-ee-sm bg-primary text-primary-foreground"
                    : "rounded-es-sm border border-border-subtle bg-slate-100 text-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-3 pb-0.5 text-[10px] opacity-80">
                  <span className="font-semibold">
                    {msg.sender_name} ({msg.sender_role})
                  </span>
                  <span dir="ltr" className="tabular-nums">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>

                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-white/20 pt-1.5">
                    {msg.attachments.map((fileId, i) => (
                      <FileViewButton
                        key={i}
                        fileId={fileId}
                        className={`flex items-center gap-1 text-[11px] underline ${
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

      {/* Reply Form */}
      <form onSubmit={handleSendMessage} className="space-y-3 border-t border-slate-100 pt-2">
        <Textarea
          rows={2}
          placeholder={t("reply_placeholder")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            {/* File attachment */}
            <div className="max-w-[160px]">
              <FileUpload
                kind="complaint"
                value={attachment}
                onChange={(id) => setAttachment(id)}
              />
            </div>

            {/* Staff Internal Note Switch */}
            {isStaff && (
              <div className="flex items-center gap-1.5 border-s border-slate-200 ps-2">
                <Switch
                  id="internal-note"
                  checked={isInternalNote}
                  onCheckedChange={setIsInternalNote}
                />
                <Label
                  htmlFor="internal-note"
                  className="cursor-pointer text-xs font-medium text-slate-700"
                >
                  {t("internal_note")}
                </Label>
              </div>
            )}
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={sending || !message.trim()}
            className="w-full sm:w-auto gap-1.5"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5 rtl-flip" />
            )}
            <span>{t("send_reply")}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
