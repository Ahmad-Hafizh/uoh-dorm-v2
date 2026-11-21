"use client";

import { Paperclip, ExternalLink } from "lucide-react";
import { FileViewButton } from "@/components/shared/FilePreview";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketAttachments({ state }: { state: TicketDetailModalState }) {
  const { lang, ticket, t } = state;
  return (
    <div className="space-y-3 pt-1">
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
        <div className="text-xs font-semibold text-slate-700">
          {lang === "ar" ? "تفاصيل البلاغ:" : "Description:"}
        </div>
        <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
          {ticket.description}
        </p>

        {/* Attachments */}
        {ticket.attachments && ticket.attachments.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              {t("attachments")}:
            </span>
            {ticket.attachments.map((fileId, i) => (
              <FileViewButton
                key={i}
                fileId={fileId}
                className="text-xs text-primary hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" />
                {lang === "ar" ? `مرفق ${i + 1}` : `Attachment ${i + 1}`}
              </FileViewButton>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
