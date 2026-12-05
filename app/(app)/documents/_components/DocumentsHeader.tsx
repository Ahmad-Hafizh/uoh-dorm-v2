"use client";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/PageHeader";
import { Plus, Lock, Unlock, Sliders } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { NewDocumentRequest } from "./NewDocumentRequest";

export function DocumentsHeader({ state }: { state: DocumentsPageState }) {
  const {
    t,
    isStaff,
    handleOpenPrintSettings,
    systemSettings,
    togglingWindow,
    toggleTicketWindow,
    setOpenNew,
    openNew,
    rows,
    studentProfile,
    load,
  } = state;

  return (
    <PageHeader
      className="print:hidden"
      title={t("documents")}
      subtitle={isStaff ? t("doc_subtitle_admin") : t("doc_subtitle_student")}
      actions={
        isStaff ? (
          <>
            {/* Print Settings Button */}
            <Button
              variant="pillSecondary"
              onClick={handleOpenPrintSettings}
              className="gap-1.5"
              data-testid="print-settings-btn"
            >
              <Sliders className="h-3.5 w-3.5 text-primary" />
              <span>{t("print_settings")}</span>
            </Button>

            {/* Ticket Window Toggle Switch */}
            <div
              className="flex min-h-10 sm:h-9 items-center gap-2.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs shadow-control"
              data-testid="ticket-window-toggle"
            >
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                {systemSettings.is_ticket_window_open ? (
                  <Unlock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                )}
                <span>{t("ticket_window_status")}:</span>
              </div>
              <span
                className={`font-semibold ${
                  systemSettings.is_ticket_window_open ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {systemSettings.is_ticket_window_open
                  ? t("ticket_window_open")
                  : t("ticket_window_closed")}
              </span>
              <Switch
                checked={systemSettings.is_ticket_window_open}
                disabled={togglingWindow}
                onCheckedChange={toggleTicketWindow}
                aria-label={t("toggle_ticket_window")}
              />
            </div>
          </>
        ) : (
          <>
            <Button
              variant="pillPrimary"
              className="w-full sm:w-auto gap-1.5"
              data-testid="new-document-btn"
              onClick={() => setOpenNew(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("new_document_request")}</span>
            </Button>
            <NewDocumentRequest
              open={openNew}
              onOpenChange={setOpenNew}
              rows={rows}
              studentProfile={studentProfile}
              systemSettings={systemSettings}
              onSuccess={() => void load()}
            />
          </>
        )
      }
    />
  );
}
