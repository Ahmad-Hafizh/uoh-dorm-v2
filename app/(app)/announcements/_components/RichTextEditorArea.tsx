"use client";

import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>{label}</Label>
        <Tabs value={mode} onValueChange={(v) => setMode(v as "write" | "preview")}>
          <TabsList variant="pill">
            <TabsTrigger value="write">{t("write_mode")}</TabsTrigger>
            <TabsTrigger value="preview">{t("preview_mode")}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <RichTextToolbar state={state} />
    </div>
  );
}
