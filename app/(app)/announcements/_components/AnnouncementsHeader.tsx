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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { Plus, X, CheckCheck, Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import FilePreview from "@/components/shared/FilePreview";
import { CategoryType } from "../_lib/types";
import { RichTextEditorArea } from "./RichTextEditorArea";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementsHeader({ state }: { state: AnnouncementsPageState }) {
  const {
    t,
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
    markingAllSeen,
    markAllSeen,
  } = state;
  const unseenCount = !isStaff ? rows.filter((a) => a.has_seen === false).length : 0;

  return (
    <PageHeader
      title={t("announcements")}
      subtitle={
        <span className="tabular-nums">
          {rows.length} {t("announcements").toLowerCase()}
        </span>
      }
      actions={
        <>
          {!isStaff && unseenCount > 0 && (
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => void markAllSeen()}
              disabled={markingAllSeen}
              className="w-full sm:w-auto gap-1.5"
              data-testid="mark-all-announcements-seen"
            >
              {markingAllSeen ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              <span>{t("ann_mark_all_seen").replace("{count}", String(unseenCount))}</span>
            </Button>
          )}
          {isStaff && (
            <Dialog open={open} onOpenChange={(o) => !saving && setOpen(o)}>
              <DialogTrigger asChild>
                <Button
                  variant="pillPrimary"
                  onClick={openNew}
                  className="w-full sm:w-auto gap-1.5"
                  data-testid="new-announcement-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("new_announcement")}</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingId ? t("edit_announcement") : t("new_announcement")}
                  </DialogTitle>
                  <DialogDescription>
                    {editingId ? t("ann_edit_dialog_desc") : t("ann_new_dialog_desc")}
                  </DialogDescription>
                </DialogHeader>
                <form
                  onSubmit={submit}
                  className="space-y-4 pt-2"
                  data-testid="announcement-form"
                >
                  {/* Titles */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>{t("title_en")}</Label>
                      <Input
                        required
                        dir="ltr"
                        className="text-start"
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
                  <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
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
                  <div className="space-y-2 border-t border-slate-100 pt-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-slate-700 tabular-nums">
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
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {form.attachment_file_ids.map((fileId) => (
                          <div
                            key={fileId}
                            className="group relative rounded-2xl border border-border-subtle bg-slate-50 p-1.5"
                          >
                            <FilePreview fileId={fileId} />
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={() => removeAttachment(fileId)}
                              className="absolute end-2 top-2 h-8 w-8 shadow-control"
                              title={t("delete")}
                              aria-label={t("delete")}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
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
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => setOpen(false)}
                      className="w-full sm:w-auto"
                    >
                      {t("cancel")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving}
                      className="w-full sm:w-auto"
                      data-testid="announcement-submit"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{editingId ? t("perm_saving") : t("perm_submitting")}</span>
                        </>
                      ) : (
                        t("submit")
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </>
      }
    />
  );
}
