"use client";

import { Paperclip, ExternalLink } from "lucide-react";
import { FileViewButton } from "@/components/shared/FilePreview";
import { TicketDetailModalState } from "../_lib/useTicketDetailModal";

export function TicketAttachments({ state }: { state: TicketDetailModalState }) {
  const { ticket, t } = state;

  return (
    <div className="space-y-2 rounded-2xl border border-border bg-white p-4 sm:p-3.5 shadow-control">
      <div className="type-badge font-semibold uppercase tracking-wide text-slate-400">
        {t("description")}
      </div>
      <p className="whitespace-pre-wrap type-body text-slate-700">
        {ticket.description}
      </p>

      {/* Inline Attachment Chips */}
      {ticket.attachments && ticket.attachments.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
          {ticket.attachments.map((fileId, i) => (
            <FileViewButton
              key={fileId + i}
              fileId={fileId}
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-primary transition-colors hover:bg-slate-100"
            >
              <Paperclip className="h-3 w-3 text-slate-500" />
              <span>
                {t("complaints_attachment_item").replace("{index}", String(i + 1))}
              </span>
              <ExternalLink className="h-3 w-3 rtl-flip" />
            </FileViewButton>
          ))}
        </div>
      )}
    </div>
  );
}
