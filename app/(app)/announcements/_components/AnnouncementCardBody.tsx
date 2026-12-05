"use client";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AlertTriangle, FileText, Eye } from "lucide-react";
import FilePreview from "@/components/shared/FilePreview";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { AnnouncementContent } from "./AnnouncementContent";
import { AnnouncementLinkedForm } from "./AnnouncementLinkedForm";
import { AnnouncementAcknowledgements } from "./AnnouncementAcknowledgements";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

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
  const { renderCategoryBadge, t, isStaff, lang, markSeen } = state;
  const isUnseen = !isStaff && a.has_seen === false;
  const locale = DATE_LOCALE[lang] ?? "en-US";

  return (
    <div className="min-w-0 flex-1">
      {/* Badge bar: Category, Pinned, New/Seen, Date */}
      <div className="flex flex-wrap items-center gap-2">
        {renderCategoryBadge(a.category)}
        {a.pinned && <StatusBadge tone="info" label={t("pinned")} />}
        {isUnseen ? (
          <Button
            type="button"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              void markSeen(a);
            }}
            className="h-6 min-h-0 gap-1 px-2.5 text-[11px] font-semibold"
            title={t("ann_mark_seen")}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>{t("new_badge")}</span>
          </Button>
        ) : !isStaff ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Eye className="h-3 w-3" />
            <span>{t("ann_seen")}</span>
          </span>
        ) : null}
        <span dir="ltr" className="text-[11px] text-muted-foreground tabular-nums">
          {new Date(a.created_at).toLocaleDateString(locale)}
        </span>
      </div>

      {/* Title */}
      <div className="mt-2 flex items-center gap-2">
        {isUrgent && <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />}
        <h3
          className={`text-base sm:text-lg font-semibold tracking-tight ${
            isUrgent ? "font-bold text-rose-950" : "text-slate-900"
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
        <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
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

      {/* ── Smart Form Integration Section ─ */}
      <AnnouncementLinkedForm state={state} a={a} />

      {/* ── Footer: Author, Acknowledgment Status & Controls ─ */}
      <AnnouncementAcknowledgements state={state} a={a} isUrgentOrPinned={isUrgentOrPinned} />
    </div>
  );
}
