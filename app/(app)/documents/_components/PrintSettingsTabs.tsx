"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Eye, Sliders } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { PrintHeaderTypeSettings } from "./PrintHeaderTypeSettings";
import { PrintLetterheadSettings } from "./PrintLetterheadSettings";
import { PrintSignatureSettings } from "./PrintSignatureSettings";
import { PrintPreviewLetterhead } from "./PrintPreviewLetterhead";
import { PrintPreviewSignatures } from "./PrintPreviewSignatures";

export function PrintSettingsTabs({ state }: { state: DocumentsPageState }) {
  const { printSettingsTab, setPrintSettingsTab, t } = state;
  return (
    <Tabs
      value={printSettingsTab}
      onValueChange={(v) => setPrintSettingsTab(v as "editor" | "preview")}
      className="flex-1 overflow-hidden flex flex-col"
    >
      <TabsList className="grid grid-cols-2 mb-4 shrink-0">
        <TabsTrigger value="editor" className="gap-2" data-testid="tab-editor-trigger">
          <Sliders className="h-4 w-4" />
          <span>{t("tab_editor")}</span>
        </TabsTrigger>
        <TabsTrigger value="preview" className="gap-2" data-testid="tab-preview-trigger">
          <Eye className="h-4 w-4" />
          <span>{t("tab_preview")}</span>
        </TabsTrigger>
      </TabsList>

      {/* TAB CONTENT: EDITOR */}
      <TabsContent
        value="editor"
        className="flex-1 overflow-y-auto pr-1 space-y-5 focus-visible:ring-0 mt-0"
        data-testid="tab-editor-content"
      >
        {/* Header Style Radio Selector */}
        <PrintHeaderTypeSettings state={state} />

        {/* Conditional Inputs based on Header Style */}
        <PrintLetterheadSettings state={state} />

        {/* Signature Area Customization */}
        <PrintSignatureSettings state={state} />
      </TabsContent>

      {/* TAB CONTENT: PREVIEW */}
      <TabsContent
        value="preview"
        className="flex-1 overflow-y-auto pr-1 focus-visible:ring-0 mt-0"
        data-testid="tab-preview-content"
      >
        <div className="bg-slate-200/70 p-4 sm:p-6 rounded-lg flex flex-col items-center justify-center">
          <div className="mb-3 text-center">
            <span className="text-xs font-bold text-slate-700 block">
              {t("print_preview_title")}
            </span>
            <span className="text-[11px] text-slate-500 block">{t("print_preview_hint")}</span>
          </div>

          {/* Simulated A4 Paper */}
          <div
            className="w-full max-w-[640px] aspect-[1/1.414] bg-white shadow-2xl border border-slate-300 rounded p-6 sm:p-8 text-black flex flex-col justify-between text-[11px] select-none transition-all"
            dir="rtl"
          >
            {/* Top Area: Letterhead Header */}
            <PrintPreviewLetterhead state={state} />

            {/* Section 3: Signature Area & Footer */}
            <PrintPreviewSignatures state={state} />
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
}
