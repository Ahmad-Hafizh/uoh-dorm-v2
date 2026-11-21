"use client";

import { Label } from "@/components/ui/label";
import { useRichTextEditorArea } from "../_lib/useRichTextEditorArea";
import { RichTextToolbar } from "./RichTextToolbar";

// ── Component: Rich Text Editor Area with Toolbar & Preview ──────────────────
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
  const { setMode, mode } = state;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={`px-2 py-0.5 rounded transition ${
              mode === "write"
                ? "bg-white font-medium text-slate-900 shadow-xs"
                : "text-muted-foreground hover:text-slate-800"
            }`}
          >
            {t("write_mode")}
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`px-2 py-0.5 rounded transition ${
              mode === "preview"
                ? "bg-white font-medium text-slate-900 shadow-xs"
                : "text-muted-foreground hover:text-slate-800"
            }`}
          >
            {t("preview_mode")}
          </button>
        </div>
      </div>

      <RichTextToolbar state={state} />
    </div>
  );
}
