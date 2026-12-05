"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AlertTriangle, FileText } from "lucide-react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import FilePreview from "@/components/shared/FilePreview";
import { AnnouncementLinkedForm } from "./AnnouncementLinkedForm";
import { AnnouncementAcknowledgements } from "./AnnouncementAcknowledgements";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

export function AnnouncementDetailDialog({ state }: { state: AnnouncementsPageState }) {
  const { activeAnnouncement, setActiveAnnouncement, lang, t, renderCategoryBadge } = state;
  if (!activeAnnouncement) return null;

  const a = activeAnnouncement;
  const title = lang === "ar" ? a.title_ar : a.title_en;
  const body = lang === "ar" ? a.body_ar : a.body_en;
  const isUrgent = a.category === "URGENT";
  const isUrgentOrPinned = isUrgent || a.pinned;
  const locale = DATE_LOCALE[lang] ?? "en-US";

  return (
    <Dialog open={!!activeAnnouncement} onOpenChange={(o) => !o && setActiveAnnouncement(null)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="space-y-2.5 text-start pe-6">
          <div className="flex flex-wrap items-center gap-2">
            {renderCategoryBadge(a.category)}
            {a.pinned && <StatusBadge tone="info" label={t("pinned")} />}
            <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
              {new Date(a.created_at).toLocaleString(locale, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>

          <DialogTitle className="flex items-start gap-2 text-lg sm:text-xl leading-snug">
            {isUrgent && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("ann_detail_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <RichTextContent text={body} />

          {a.attachment_file_ids && a.attachment_file_ids.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>{t("attachments")}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {a.attachment_file_ids.map((fileId) => (
                  <FilePreview key={fileId} fileId={fileId} />
                ))}
              </div>
            </div>
          )}

          <AnnouncementLinkedForm state={state} a={a} />
          <AnnouncementAcknowledgements state={state} a={a} isUrgentOrPinned={isUrgentOrPinned} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
