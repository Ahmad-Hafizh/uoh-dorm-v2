"use client";

import { useState } from "react";
import { AlertTriangle, Eye, FileText, Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RichTextContent } from "@/components/shared/RichTextContent";
import FileUpload from "@/components/shared/FileUpload";
import FilePreview from "@/components/shared/FilePreview";
import { CategoryType } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { RichTextEditorArea } from "./RichTextEditorArea";

const CATEGORY_DOT: Record<CategoryType, string> = {
  GENERAL: "bg-slate-400",
  URGENT: "bg-rose-600",
  TRANSPORT: "bg-blue-600",
  IMMIGRATION: "bg-amber-500",
  EVENT: "bg-emerald-600",
};

export function AnnouncementFormDialog({ state }: { state: AnnouncementsPageState }) {
  const {
    t,
    lang,
    open,
    setOpen,
    editingId,
    submitForm,
    form,
    setForm,
    removeAttachment,
    saving,
    renderCategoryBadge,
  } = state;

  const [contentLang, setContentLang] = useState<"en" | "ar">(lang === "ar" ? "ar" : "en");
  const [isPreview, setIsPreview] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (saving) return;
    if (!next) {
      setIsPreview(false);
    } else {
      setContentLang(lang === "ar" ? "ar" : "en");
      setIsPreview(false);
    }
    setOpen(next);
  };

  const enComplete = Boolean(form.title_en.trim() && form.body_en.trim());
  const arComplete = Boolean(form.title_ar.trim() && form.body_ar.trim());

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.title_en.trim() || !form.body_en.trim()) {
      setIsPreview(false);
      setContentLang("en");
      toast.error(t("ann_missing_en_fields"));
      return;
    }
    if (!form.title_ar.trim() || !form.body_ar.trim()) {
      setIsPreview(false);
      setContentLang("ar");
      toast.error(t("ann_missing_ar_fields"));
      return;
    }
    await submitForm();
    setIsPreview(false);
  };

  const previewTitle =
    contentLang === "ar"
      ? form.title_ar.trim() || form.title_en.trim() || "—"
      : form.title_en.trim() || form.title_ar.trim() || "—";
  const previewBody =
    contentLang === "ar"
      ? form.body_ar.trim() || form.body_en.trim()
      : form.body_en.trim() || form.body_ar.trim();
  const isUrgent = form.category === "URGENT";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle className="type-section-title font-bold text-slate-900">
            {isPreview
              ? t("ann_preview_title")
              : editingId
                ? t("edit_announcement")
                : t("new_announcement")}
          </DialogTitle>
          <DialogDescription className="type-meta text-slate-500">
            {isPreview
              ? t("ann_preview_desc")
              : editingId
                ? t("ann_edit_dialog_desc")
                : t("ann_new_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4 pt-1" data-testid="announcement-form">
          {isPreview ? (
            /* ── Live Announcement Preview ────────────────────────────── */
            <div className="space-y-4" data-testid="announcement-live-preview">
              {/* Preview Language Switcher */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {renderCategoryBadge(form.category)}
                  {form.pinned && <StatusBadge tone="info" label={t("pinned")} />}
                </div>
                <div className="inline-flex items-center rounded-full bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setContentLang("en")}
                    className={`rounded-full px-3 py-1 type-badge font-semibold transition-colors ${
                      contentLang === "en"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentLang("ar")}
                    className={`rounded-full px-3 py-1 type-badge font-semibold transition-colors ${
                      contentLang === "ar"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    العربية
                  </button>
                </div>
              </div>

              <div
                dir={contentLang === "ar" ? "rtl" : "ltr"}
                className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 sm:p-5 space-y-4 text-start"
              >
                <div className="flex items-start gap-2">
                  {isUrgent && (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  )}
                  <h3 className="text-lg font-bold text-slate-900 leading-snug">{previewTitle}</h3>
                </div>

                <div className="border-t border-slate-200/70 pt-3.5">
                  {previewBody ? (
                    <RichTextContent text={previewBody} />
                  ) : (
                    <p className="type-meta italic text-slate-400">{t("no_data")}</p>
                  )}
                </div>

                {form.attachment_file_ids.length > 0 && (
                  <div className="space-y-2 border-t border-slate-200/70 pt-3.5">
                    <div className="flex items-center gap-1.5 type-meta font-semibold uppercase tracking-wide text-slate-500">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {t("attachments")} ({form.attachment_file_ids.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {form.attachment_file_ids.map((fileId) => (
                        <FilePreview key={fileId} fileId={fileId} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ── Sectioned Bilingual Editor ──────────────────────────── */
            <>
              {/* Section 1: Bilingual Content Card */}
              <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500">
                    {t("ann_sec_content")}
                  </h3>

                  {/* EN / AR Language Switcher Pill */}
                  <div
                    className="inline-flex items-center rounded-full bg-slate-200/70 p-0.5"
                    role="tablist"
                    aria-label={t("ann_sec_content")}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={contentLang === "en"}
                      onClick={() => setContentLang("en")}
                      data-testid="ann-lang-tab-en"
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 type-badge font-semibold transition-all ${
                        contentLang === "en"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>English *</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          enComplete ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={contentLang === "ar"}
                      onClick={() => setContentLang("ar")}
                      data-testid="ann-lang-tab-ar"
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 type-badge font-semibold transition-all ${
                        contentLang === "ar"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>العربية *</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          arComplete ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {contentLang === "en" ? (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label className="type-label font-medium text-slate-700">
                        {t("title_en")} <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        dir="ltr"
                        className="bg-white text-start"
                        value={form.title_en}
                        onChange={(e) => setForm({ ...form, title_en: e.target.value })}
                        data-testid="ann-title-en"
                      />
                    </div>

                    <RichTextEditorArea
                      label={t("body_en")}
                      value={form.body_en}
                      onChange={(val) => setForm({ ...form, body_en: val })}
                      dir="ltr"
                      required
                      t={t}
                    />
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label className="type-label font-medium text-slate-700">
                        {t("title_ar")} <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        dir="rtl"
                        className="bg-white text-start"
                        value={form.title_ar}
                        onChange={(e) => setForm({ ...form, title_ar: e.target.value })}
                        data-testid="ann-title-ar"
                      />
                    </div>

                    <RichTextEditorArea
                      label={t("body_ar")}
                      value={form.body_ar}
                      onChange={(val) => setForm({ ...form, body_ar: val })}
                      dir="rtl"
                      required
                      t={t}
                    />
                  </div>
                )}
              </section>

              {/* Section 2: Classification & Visibility */}
              <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3.5">
                <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500">
                  {t("ann_sec_classification")}
                </h3>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:items-end">
                  <div className="space-y-1.5">
                    <Label className="type-label font-medium text-slate-700">
                      {t("category")}
                    </Label>
                    <Select
                      value={form.category}
                      onValueChange={(val: CategoryType) => setForm({ ...form, category: val })}
                    >
                      <SelectTrigger className="bg-white" data-testid="ann-category-select">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              CATEGORY_DOT[form.category] || "bg-slate-400"
                            }`}
                          />
                          <SelectValue />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          [
                            ["GENERAL", "cat_general"],
                            ["URGENT", "cat_urgent"],
                            ["TRANSPORT", "cat_transport"],
                            ["IMMIGRATION", "cat_immigration"],
                            ["EVENT", "cat_event"],
                          ] as const
                        ).map(([val, key]) => (
                          <SelectItem key={val} value={val}>
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${CATEGORY_DOT[val]}`}
                              />
                              <span>{t(key)}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <Label
                        htmlFor="pin"
                        className="type-label font-semibold text-slate-900 cursor-pointer block"
                      >
                        {t("ann_pin_top_label")}
                      </Label>
                      <p className="type-meta text-slate-500 leading-snug">
                        {t("ann_pin_top_desc")}
                      </p>
                    </div>
                    <Switch
                      id="pin"
                      checked={form.pinned}
                      onCheckedChange={(v) => setForm({ ...form, pinned: v })}
                      data-testid="ann-pin-switch"
                    />
                  </div>
                </div>
              </section>

              {/* Section 3: Media Attachments (Max 2 files) */}
              <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 tabular-nums">
                    {t("attachments")} ({form.attachment_file_ids.length} / 2)
                  </h3>
                  {form.attachment_file_ids.length >= 2 && (
                    <span className="type-meta text-slate-500">{t("max_files_reached")}</span>
                  )}
                </div>

                {form.attachment_file_ids.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {form.attachment_file_ids.map((fileId) => (
                      <div
                        key={fileId}
                        className="group relative rounded-2xl border border-border-subtle bg-white p-1.5"
                      >
                        <FilePreview fileId={fileId} />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          onClick={() => removeAttachment(fileId)}
                          className="absolute end-2 top-2 h-7 w-7 shadow-control"
                          title={t("delete")}
                          aria-label={t("delete")}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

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
              </section>
            </>
          )}

          {/* Footer: [Cancel] [Preview / Back to Edit] [Publish Notice] */}
          <DialogFooter className="border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="pillSecondary"
              disabled={saving}
              onClick={() => handleOpenChange(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="pillSecondary"
              disabled={saving}
              onClick={() => setIsPreview((p) => !p)}
              className="w-full sm:w-auto gap-1.5"
              data-testid="announcement-preview-btn"
            >
              {isPreview ? (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{t("ann_back_to_edit")}</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t("preview_mode")}</span>
                </>
              )}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={saving}
              className="w-full sm:w-auto gap-1.5"
              data-testid="announcement-submit"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {saving
                  ? editingId
                    ? t("perm_saving")
                    : t("perm_submitting")
                  : editingId
                    ? t("save")
                    : t("ann_publish_btn")}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
