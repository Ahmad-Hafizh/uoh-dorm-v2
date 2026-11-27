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
    lang,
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
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          {t("conversation_thread")}
        </h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void onRefresh()}
          className="h-6 w-6 p-0 text-slate-400 hover:text-slate-600"
        >
          <RefreshCw className="h-3 w-3" />
        </Button>
      </div>

      <div className="space-y-3 max-h-[35vh] overflow-y-auto pe-1">
        {(!ticket.messages || ticket.messages.length === 0) && (
          <div className="py-6 text-center text-xs text-muted-foreground">
            {lang === "ar"
              ? "لا توجد رسائل سابقة. يمكنك كتابة رد أدناه."
              : "No messages yet. Send a reply below."}
          </div>
        )}

        {ticket.messages?.map((msg) => {
          const isMine = Boolean(user && msg.sender_id === user.id);
          const isInternal = msg.is_internal_note;

          if (isInternal) {
            return (
              <div
                key={msg.id}
                className="bg-amber-50/90 border border-amber-200 rounded-lg p-3 text-xs space-y-1.5"
                data-testid={`internal-note-${msg.id}`}
              >
                <div className="flex items-center justify-between text-amber-800 font-semibold">
                  <span className="flex items-center gap-1">
                    <Lock className="h-3 w-3 text-amber-600" />
                    {t("internal_note_badge")} · {msg.sender_name}
                  </span>
                  <span className="text-[10px] text-amber-600 tabular-nums">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="pt-1.5 border-t border-amber-200/80 flex items-center gap-2">
                    {msg.attachments.map((fileId, i) => (
                      <FileViewButton
                        key={i}
                        fileId={fileId}
                        className="text-[11px] underline flex items-center gap-1 text-amber-900"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {lang === "ar" ? "مرفق" : "Attachment"}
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
                className={`max-w-[85%] rounded-xl p-3 text-xs space-y-1 ${
                  isMine
                    ? "bg-primary text-primary-foreground rounded-ee-xs"
                    : "bg-slate-100 text-slate-900 rounded-es-xs border border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 pb-0.5">
                  <span className="font-semibold">
                    {msg.sender_name} ({msg.sender_role})
                  </span>
                  <span className="tabular-nums">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>

                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="pt-1.5 border-t border-white/20 flex items-center gap-2">
                    {msg.attachments.map((fileId, i) => (
                      <FileViewButton
                        key={i}
                        fileId={fileId}
                        className={`text-[11px] underline flex items-center gap-1 ${
                          isMine ? "text-white" : "text-primary"
                        }`}
                      >
                        <ExternalLink className="h-3 w-3" />
                        {lang === "ar" ? "مرفق" : "Attachment"}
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
      <form onSubmit={handleSendMessage} className="space-y-3 pt-2 border-t border-slate-100">
        <Textarea
          rows={2}
          placeholder={t("reply_placeholder")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {/* File attachment */}
            <div className="max-w-[140px]">
              <FileUpload
                kind="complaint"
                value={attachment}
                onChange={(id) => setAttachment(id)}
              />
            </div>

            {/* Staff Internal Note Switch */}
            {isStaff && (
              <div className="flex items-center gap-1.5 ps-2 border-s border-slate-200">
                <Switch
                  id="internal-note"
                  checked={isInternalNote}
                  onCheckedChange={setIsInternalNote}
                />
                <Label
                  htmlFor="internal-note"
                  className="text-xs cursor-pointer text-slate-700 font-medium"
                >
                  {t("internal_note")}
                </Label>
              </div>
            )}
          </div>

          <Button type="submit" size="sm" disabled={sending || !message.trim()} className="gap-1.5">
            <Send className="h-3.5 w-3.5" />
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("send_reply")}
          </Button>
        </div>
      </form>
    </div>
  );
}
