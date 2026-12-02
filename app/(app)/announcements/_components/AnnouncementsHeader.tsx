"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, X, CheckCheck } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import FilePreview from "@/components/shared/FilePreview";
import { CategoryType } from "../_lib/types";
import { RichTextEditorArea } from "./RichTextEditorArea";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementsHeader({ state }: { state: AnnouncementsPageState }) {
  const {
    t,
    lang,
    rows,
    isStaff,
    open,
    setOpen,
    openNew,
    editingId,
    submit,
    form,
    setForm,
    removeAttachment,
    saving,
    markAllSeen,
  } = state;
  const unseenCount = !isStaff ? rows.filter((a) => a.has_seen === false).length : 0;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("announcements")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {rows.length} {t("announcements").toLowerCase()}
        </p>
      </div>
      {!isStaff && unseenCount > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void markAllSeen()}
          className="gap-1.5 text-xs"
          data-testid="mark-all-announcements-seen"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          {lang === "ar"
            ? `تحديد الكل كمقروء (${unseenCount})`
            : `Mark all as seen (${unseenCount})`}
        </Button>
      )}
      {isStaff && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={openNew}
              className="gap-2 shadow-xs"
              data-testid="new-announcement-btn"
            >
              <Plus className="h-4 w-4" />
              {t("new_announcement")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingId ? t("edit_announcement") : t("new_announcement")}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4 pt-2" data-testid="announcement-form">
              {/* Titles */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("title_en")}</Label>
                  <Input
                    required
                    value={form.title_en}
                    onChange={(e) => setForm({ ...form, title_en: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("title_ar")}</Label>
                  <Input
                    required
                    dir="rtl"
                    value={form.title_ar}
                    onChange={(e) => setForm({ ...form, title_ar: e.target.value })}
                  />
                </div>
              </div>

              {/* Bodies with Rich Text Toolbar & Preview */}
              <RichTextEditorArea
                label={t("body_en")}
                value={form.body_en}
                onChange={(val) => setForm({ ...form, body_en: val })}
                dir="ltr"
                required
                t={t}
              />
              <RichTextEditorArea
                label={t("body_ar")}
                value={form.body_ar}
                onChange={(val) => setForm({ ...form, body_ar: val })}
                dir="rtl"
                required
                t={t}
              />

              {/* Category & Pin */}
              <div className="grid gap-4 sm:grid-cols-2 items-end">
                <div className="space-y-1.5">
                  <Label>{t("category")}</Label>
                  <Select
                    value={form.category}
                    onValueChange={(val: CategoryType) => setForm({ ...form, category: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GENERAL">{t("cat_general")}</SelectItem>
                      <SelectItem value="URGENT">{t("cat_urgent")}</SelectItem>
                      <SelectItem value="TRANSPORT">{t("cat_transport")}</SelectItem>
                      <SelectItem value="IMMIGRATION">{t("cat_immigration")}</SelectItem>
                      <SelectItem value="EVENT">{t("cat_event")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 pb-2">
                  <Switch
                    id="pin"
                    checked={form.pinned}
                    onCheckedChange={(v) => setForm({ ...form, pinned: v })}
                  />
                  <Label htmlFor="pin" className="cursor-pointer">
                    {t("pin")}
                  </Label>
                </div>
              </div>

              {/* Media Attachments (Max 2 files) */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700">
                    {t("attachments")} ({form.attachment_file_ids.length}/2)
                  </Label>
                  {form.attachment_file_ids.length >= 2 && (
                    <span className="text-[11px] text-muted-foreground">
                      {t("max_files_reached")}
                    </span>
                  )}
                </div>

                {/* List of currently attached files */}
                {form.attachment_file_ids.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {form.attachment_file_ids.map((fileId) => (
                      <div
                        key={fileId}
                        className="relative group rounded-md border border-slate-200 p-1.5 bg-slate-50"
                      >
                        <FilePreview fileId={fileId} />
                        <button
                          type="button"
                          onClick={() => removeAttachment(fileId)}
                          className="absolute top-2 end-2 p-1 rounded-full bg-destructive text-white hover:bg-destructive/90 shadow-xs transition"
                          title={t("delete")}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* FileUpload input if fewer than 2 files */}
                {form.attachment_file_ids.length < 2 && (
                  <FileUpload
                    kind="announcements"
                    value={null}
                    onChange={(id) => {
                      if (id && !form.attachment_file_ids.includes(id)) {
                        setForm((prev) => ({
                          ...prev,
                          attachment_file_ids: [...prev.attachment_file_ids, id],
                        }));
                      }
                    }}
                    accept="image/*,.pdf"
                    label={t("upload_attachment")}
                  />
                )}
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={saving} data-testid="announcement-submit">
                  {t("submit")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
