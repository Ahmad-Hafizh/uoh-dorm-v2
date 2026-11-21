"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Bold, Italic, Heading3, List, ListOrdered, Link2 } from "lucide-react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import { RichTextEditorAreaState } from "../_lib/useRichTextEditorArea";

export function RichTextToolbar({ state }: { state: RichTextEditorAreaState }) {
  const { mode, applyFormat, t, textareaRef, required, dir, value, onChange } = state;
  return (
    <>
      {mode === "write" ? (
        <div className="rounded-md border border-slate-200 bg-white shadow-xs focus-within:ring-1 focus-within:ring-primary/40 focus-within:border-primary">
          {/* Formatting Toolbar */}
          <div className="flex items-center gap-1 border-b border-slate-100 p-1.5 bg-slate-50/70 text-slate-700">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("bold")}
              title={t("format_bold")}
              className="h-7 w-7 p-0"
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("italic")}
              title={t("format_italic")}
              className="h-7 w-7 p-0"
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("heading")}
              title={t("format_heading")}
              className="h-7 w-7 p-0"
            >
              <Heading3 className="h-3.5 w-3.5" />
            </Button>
            <div className="h-4 w-px bg-slate-200 mx-0.5" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("bullet")}
              title={t("format_bullet")}
              className="h-7 w-7 p-0"
            >
              <List className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("numbered")}
              title={t("format_numbered")}
              className="h-7 w-7 p-0"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </Button>
            <div className="h-4 w-px bg-slate-200 mx-0.5" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => applyFormat("link")}
              title={t("format_link")}
              className="h-7 w-7 p-0"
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
            className="border-0 shadow-none focus-visible:ring-0 rounded-t-none resize-y text-xs sm:text-sm font-sans"
          />
        </div>
      ) : (
        <div
          dir={dir}
          className="min-h-[125px] max-h-[220px] overflow-y-auto p-3 rounded-md border border-slate-200 bg-slate-50/50"
        >
          {value.trim() ? (
            <RichTextContent text={value} />
          ) : (
            <span className="text-xs text-muted-foreground italic">{t("no_data")}</span>
          )}
        </div>
      )}
    </>
  );
}
