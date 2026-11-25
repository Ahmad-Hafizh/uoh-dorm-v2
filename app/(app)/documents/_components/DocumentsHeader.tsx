"use client";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Lock, Unlock, Sliders, Layers } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { NewDocumentRequest } from "./NewDocumentRequest";

export function DocumentsHeader({ state }: { state: DocumentsPageState }) {
  const {
    t,
    lang,
    filteredRows,
    isStaff,
    setManageTypesOpen,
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
    <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("documents")}</h1>
        {isStaff && (
          <p className="text-muted-foreground mt-1 text-sm">
            {filteredRows.length} {t("documents").toLowerCase()}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Admin / Staff Controls: Manage Types, Print Settings & Ticket Window Toggle */}
        {isStaff && (
          <>
            {/* Manage Owned Document & Request Types */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setManageTypesOpen(true)}
              className="gap-1.5 bg-white"
              data-testid="manage-doc-types-btn"
            >
              <Layers className="h-4 w-4 text-primary" />
              <span>{lang === "ar" ? "إدارة الأنواع" : "Manage Types"}</span>
            </Button>

            {/* Print Settings Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenPrintSettings}
              className="gap-1.5"
              data-testid="print-settings-btn"
            >
              <Sliders className="h-4 w-4 text-primary" />
              <span>{t("print_settings")}</span>
            </Button>

            {/* Ticket Window Toggle Switch */}
            <div
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm"
              data-testid="ticket-window-toggle"
            >
              <div className="flex items-center gap-1.5 font-medium">
                {systemSettings.is_ticket_window_open ? (
                  <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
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
        )}

        {/* Student: New Request Button & Dialog */}
        {!isStaff && (
          <>
            <Button
              className="gap-2"
              data-testid="new-document-btn"
              onClick={() => setOpenNew(true)}
            >
              <Plus className="h-4 w-4" />
              {t("new_document_request")}
            </Button>
            <NewDocumentRequest
              open={openNew}
              onOpenChange={setOpenNew}
              rows={rows}
              studentProfile={studentProfile}
              systemSettings={systemSettings}
              onSuccess={load}
            />
          </>
        )}
      </div>
    </div>
  );
}
