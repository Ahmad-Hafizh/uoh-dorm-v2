"use client";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Eye, Sliders } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintSettingsFooter({ state }: { state: DocumentsPageState }) {
  const {
    printSettingsTab,
    setPrintSettingsTab,
    t,
    setOpenPrintSettings,
    savingPrintSettings,
    savePrintSettings,
  } = state;
  return (
    <DialogFooter className="shrink-0 pt-3 border-t border-slate-100 flex items-center justify-between sm:justify-between w-full">
      <div className="text-xs text-muted-foreground hidden sm:block">
        {printSettingsTab === "editor" ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPrintSettingsTab("preview")}
            className="text-xs gap-1 text-primary hover:text-primary"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{t("tab_preview")}</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPrintSettingsTab("editor")}
            className="text-xs gap-1 text-primary hover:text-primary"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>{t("tab_editor")}</span>
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setOpenPrintSettings(false)}>
          {t("cancel")}
        </Button>
        <Button
          type="button"
          disabled={savingPrintSettings}
          onClick={savePrintSettings}
          data-testid="print-settings-save"
        >
          {savingPrintSettings ? t("updating") : t("save")}
        </Button>
      </div>
    </DialogFooter>
  );
}
