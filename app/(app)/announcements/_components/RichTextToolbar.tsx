"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Bold, Italic, Heading3, List, ListOrdered, Link2 } from "lucide-react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import { RichTextEditorAreaState } from "../_lib/useRichTextEditorArea";

export function RichTextToolbar({ state }: { state: RichTextEditorAreaState }) {
  const {
    mode,
    applyFormat,
    t,
    textareaRef,
    required,
    dir,
    value,
    onChange,
    linkDialogOpen,
    setLinkDialogOpen,
    linkUrl,
    setLinkUrl,
    confirmInsertLink,
  } = state;

  return (
    <>
      {mode === "write" ? (
        <div className="rounded-lg border border-input bg-white shadow-control focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/40">
          {/* Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-slate-50/70 p-1.5 text-slate-700">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("bold")}
              title={t("format_bold")}
              aria-label={t("format_bold")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("italic")}
              title={t("format_italic")}
              aria-label={t("format_italic")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("heading")}
              title={t("format_heading")}
              aria-label={t("format_heading")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <Heading3 className="h-3.5 w-3.5" />
            </Button>
            <div className="mx-0.5 h-4 w-px bg-slate-200" />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("bullet")}
              title={t("format_bullet")}
              aria-label={t("format_bullet")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <List className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("numbered")}
              title={t("format_numbered")}
              aria-label={t("format_numbered")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </Button>
            <div className="mx-0.5 h-4 w-px bg-slate-200" />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => applyFormat("link")}
              title={t("format_link")}
              aria-label={t("format_link")}
              className="h-9 w-9 sm:h-8 sm:w-8"
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Textarea
            ref={textareaRef}
            required={required}
            rows={4}
            dir={dir}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="resize-y rounded-t-none border-0 font-sans shadow-none focus-visible:ring-0"
          />
        </div>
      ) : (
        <div
          dir={dir}
          className="min-h-[125px] max-h-[220px] overflow-y-auto rounded-lg border border-border-subtle bg-slate-50/50 p-3"
        >
          {value.trim() ? (
            <RichTextContent text={value} />
          ) : (
            <span className="text-xs italic text-muted-foreground">{t("no_data")}</span>
          )}
        </div>
      )}

      {/* Localized Insert Link Dialog (replaces window.prompt) */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("format_link")}</DialogTitle>
            <DialogDescription>{t("ann_insert_link_desc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label>{t("ann_insert_link_url_label")}</Label>
            <Input
              type="url"
              dir="ltr"
              className="text-start"
              placeholder="https://uoh.edu.sa"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmInsertLink();
                }
              }}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              onClick={confirmInsertLink}
              className="w-full sm:w-auto"
            >
              {t("ann_insert_link_confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
