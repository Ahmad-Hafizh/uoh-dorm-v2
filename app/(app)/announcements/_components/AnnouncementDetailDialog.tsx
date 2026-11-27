"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, FileText, Pin } from "lucide-react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import FilePreview from "@/components/shared/FilePreview";
import { AnnouncementLinkedForm } from "./AnnouncementLinkedForm";
import { AnnouncementAcknowledgements } from "./AnnouncementAcknowledgements";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementDetailDialog({ state }: { state: AnnouncementsPageState }) {
  const { activeAnnouncement, setActiveAnnouncement, lang, t, renderCategoryBadge } = state;
  if (!activeAnnouncement) return null;

  const a = activeAnnouncement;
  const title = lang === "ar" ? a.title_ar : a.title_en;
  const body = lang === "ar" ? a.body_ar : a.body_en;
  const isUrgent = a.category === "URGENT";
  const isUrgentOrPinned = isUrgent || a.pinned;

  return (
    <Dialog open={!!activeAnnouncement} onOpenChange={(o) => !o && setActiveAnnouncement(null)}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader className="space-y-2.5 text-start">
          <div className="flex items-center gap-2 flex-wrap">
            {renderCategoryBadge(a.category)}
            {a.pinned && (
              <Badge className="bg-primary/10 text-primary hover:bg-primary/15 gap-1 text-[11px]">
                <Pin className="h-3 w-3" />
                {t("pinned")}
              </Badge>
            )}
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {new Date(a.created_at).toLocaleString(lang === "ar" ? "ar-SA" : "en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>

          <DialogTitle className="flex items-start gap-2 text-xl leading-snug">
            {isUrgent && <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />}
            <span>{title}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="pt-2 space-y-4">
          <RichTextContent text={body} />

          {a.attachment_file_ids && a.attachment_file_ids.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>{t("attachments")}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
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
