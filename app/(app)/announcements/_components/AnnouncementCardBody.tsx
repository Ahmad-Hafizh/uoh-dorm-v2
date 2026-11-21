"use client";

import { Badge } from "@/components/ui/badge";
import { Pin, AlertTriangle, FileText } from "lucide-react";
import FilePreview from "@/components/shared/FilePreview";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { AnnouncementContent } from "./AnnouncementContent";
import { AnnouncementLinkedForm } from "./AnnouncementLinkedForm";
import { AnnouncementAcknowledgements } from "./AnnouncementAcknowledgements";

export function AnnouncementCardBody({
  state,
  a,
  isUrgent,
  title,
  isExpanded,
  isLong,
  body,
  isUrgentOrPinned,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
  isUrgent: boolean;
  title: string;
  isExpanded: boolean;
  isLong: boolean;
  body: string;
  isUrgentOrPinned: boolean;
}) {
  const { renderCategoryBadge, t } = state;
  return (
    <div className="min-w-0 flex-1">
      {/* Badge bar: Category, Pinned, Date */}
      <div className="flex items-center gap-2 flex-wrap">
        {renderCategoryBadge(a.category)}
        {a.pinned && (
          <Badge className="bg-primary/10 text-primary hover:bg-primary/15 gap-1 text-[11px]">
            <Pin className="h-3 w-3" />
            {t("pinned")}
          </Badge>
        )}
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {new Date(a.created_at).toLocaleDateString()}
        </span>
      </div>

      {/* Title */}
      <div className="flex items-center gap-2 mt-2">
        {isUrgent && <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />}
        <h3
          className={`text-lg font-semibold tracking-tight ${
            isUrgent ? "text-red-950 font-bold" : "text-slate-900"
          }`}
        >
          {title}
        </h3>
      </div>

      {/* Formatted Rich Text Body with Read more / Show less toggle */}
      <AnnouncementContent
        state={state}
        isExpanded={isExpanded}
        isLong={isLong}
        body={body}
        a={a}
      />

      {/* Media Attachments Preview */}
      {a.attachment_file_ids && a.attachment_file_ids.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100/80 space-y-2">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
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

      {/* ── Smart Form Integration Section (No duplicate badges) ─ */}
      <AnnouncementLinkedForm state={state} a={a} />

      {/* ── Footer: Author, Acknowledgment Status & Controls ─ */}
      <AnnouncementAcknowledgements state={state} a={a} isUrgentOrPinned={isUrgentOrPinned} />
    </div>
  );
}
