"use client";

import { Label } from "@/components/ui/label";
import { useRichTextEditorArea } from "../_lib/useRichTextEditorArea";
import { RichTextToolbar } from "./RichTextToolbar";

// ── Component: Rich Text Editor Area with Formatting Toolbar ──────────────────
export function RichTextEditorArea({
  label,
  value,
  onChange,
  dir = "ltr",
  required = false,
  t,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  dir?: "ltr" | "rtl";
  required?: boolean;
  t: (k: string) => string;
}) {
  const state = useRichTextEditorArea({ label, value, onChange, dir, required, t });
  return (
    <div className="space-y-1.5">
      <Label className="type-label font-medium text-slate-700">
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      <RichTextToolbar state={state} />
    </div>
  );
}
