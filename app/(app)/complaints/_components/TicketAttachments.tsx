"use client";

import { Paperclip, ExternalLink } from "lucide-react";
import { FileViewButton } from "@/components/shared/FilePreview";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketAttachments({ state }: { state: TicketDetailModalState }) {
  const { ticket, t } = state;
  return (
    <div className="space-y-3 pt-1">
      <div className="space-y-2 rounded-2xl border border-border-subtle bg-white p-4">
        <div className="text-xs font-semibold text-slate-700">
          {t("complaints_description_label")}
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
          {ticket.description}
        </p>

        {/* Attachments */}
        {ticket.attachments && ticket.attachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Paperclip className="h-3 w-3" />
              <span>{t("attachments")}:</span>
            </span>
            {ticket.attachments.map((fileId, i) => (
              <FileViewButton
                key={i}
                fileId={fileId}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3 rtl-flip" />
                <span>
                  {t("complaints_attachment_item").replace("{index}", String(i + 1))}
                </span>
              </FileViewButton>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
