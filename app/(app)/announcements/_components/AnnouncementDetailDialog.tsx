"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RichTextContent } from "@/components/shared/RichTextContent";
import FilePreview from "@/components/shared/FilePreview";
import { AnnouncementLinkedForm } from "./AnnouncementLinkedForm";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA-u-ca-gregory",
  en: "en-US",
};

export function AnnouncementDetailDialog({ state }: { state: AnnouncementsPageState }) {
  const {
    activeAnnouncement,
    setActiveAnnouncement,
    lang,
    t,
    isStaff,
    renderCategoryBadge,
    openEdit,
    togglePin,
    pinningId,
    setDeleteTarget,
    handleAcknowledge,
    acknowledging,
  } = state;

  if (!activeAnnouncement) return null;

  const a = activeAnnouncement;
  const title = lang === "ar" ? a.title_ar || a.title_en : a.title_en || a.title_ar;
  const body = lang === "ar" ? a.body_ar || a.body_en : a.body_en || a.body_ar;
  const isUrgent = a.category === "URGENT";
  const isUrgentOrPinned = isUrgent || a.pinned;
  const locale = DATE_LOCALE[lang] ?? "en-US";
  const isAckBusy = acknowledging === a.id;
  const isPinning = pinningId === a.id;

  return (
    <Dialog open={!!activeAnnouncement} onOpenChange={(o) => !o && setActiveAnnouncement(null)}>
      <DialogContent size="lg" data-testid="announcement-detail-dialog">
        <DialogHeader className="space-y-2.5 text-start pe-8">
          <div className="flex flex-wrap items-center gap-2">
            {renderCategoryBadge(a.category)}
            {a.pinned && <StatusBadge tone="info" label={t("pinned")} />}
            <span dir="ltr" className="type-meta text-slate-400 tabular-nums">
              {new Date(a.created_at).toLocaleString(locale, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>

          <DialogTitle className="flex items-start gap-2 text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            {isUrgent && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("ann_detail_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Rich Text Body */}
          <div className="border-t border-slate-100 pt-3.5">
            <RichTextContent text={body} />
          </div>

          {/* Attachments Grid */}
          {a.attachment_file_ids && a.attachment_file_ids.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3.5">
              <div className="flex items-center gap-1.5 type-meta font-semibold uppercase tracking-wide text-slate-500">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  {t("attachments")} ({a.attachment_file_ids.length})
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {a.attachment_file_ids.map((fileId) => (
                  <FilePreview key={fileId} fileId={fileId} />
                ))}
              </div>
            </div>
          )}

          {/* Linked Form Card */}
          <AnnouncementLinkedForm state={state} a={a} />

          {/* Author & Acknowledgements Card */}
          <div className="rounded-2xl border border-border-subtle bg-slate-50/70 p-4 space-y-2">
            <div className="type-meta font-semibold uppercase tracking-wide text-slate-500">
              {t("ann_sec_author_ack")}
            </div>
            <div className="type-body font-semibold text-slate-900">
              {t("ann_posted_by").replace("{author}", a.author_name)}
            </div>
            {isUrgentOrPinned && (
              <p className="type-meta text-slate-500">{t("ann_ack_policy_note")}</p>
            )}
            {isStaff && isUrgentOrPinned && (
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 type-badge font-semibold text-emerald-700 tabular-nums">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {a.acknowledged_count || 0} {t("acknowledged_count")}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        {(isStaff || isUrgentOrPinned) && (
          <DialogFooter className="border-t border-slate-100 pt-4 sm:items-center sm:justify-between">
            {isStaff ? (
              <>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="pillSecondary"
                    onClick={() => {
                      setActiveAnnouncement(null);
                      openEdit(a);
                    }}
                    className="w-full sm:w-auto gap-1.5"
                    data-testid="detail-edit-ann-btn"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t("edit_announcement")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="pillSecondary"
                    disabled={isPinning}
                    onClick={() => void togglePin(a)}
                    className="w-full sm:w-auto gap-1.5"
                    data-testid="detail-pin-ann-btn"
                  >
                    {isPinning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" />
                    )}
                    <span>{a.pinned ? t("unpin") : t("pin")}</span>
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => setDeleteTarget(a)}
                  className="w-full sm:w-auto gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  data-testid="detail-delete-ann-btn"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("delete")}</span>
                </Button>
              </>
            ) : (
              <div className="flex w-full justify-end">
                {a.has_acknowledged ? (
                  <StatusBadge tone="success" label={t("acknowledged_badge")} />
                ) : (
                  <Button
                    type="button"
                    variant="pillSecondary"
                    disabled={isAckBusy}
                    onClick={() => void handleAcknowledge(a.id)}
                    className="w-full sm:w-auto gap-1.5 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    data-testid="detail-ack-ann-btn"
                  >
                    {isAckBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-amber-700" />
                    )}
                    <span>{t("acknowledge_btn")}</span>
                  </Button>
                )}
              </div>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
