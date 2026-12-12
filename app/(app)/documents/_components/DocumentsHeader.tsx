"use client";

import { Button } from "@/components/ui/button";
import { Download, Loader2, Plus, SlidersHorizontal } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { NewDocumentRequest } from "./NewDocumentRequest";

export function DocumentsHeader({ state }: { state: DocumentsPageState }) {
  const {
    t,
    isStaff,
    canExportDocs,
    canDormSettings,
    exportingCsv,
    handleOpenPrintSettings,
    handleHeaderExportCsv,
    setOpenNew,
    openNew,
    setAddStudentDocOpen,
    rows,
    studentProfile,
    systemSettings,
    load,
  } = state;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 print:hidden"
      data-testid="documents-header"
    >
      <h1 className="type-page-title font-bold tracking-tight text-slate-900">{t("documents")}</h1>

      <div className="flex flex-wrap items-center gap-2">
        {isStaff ? (
          <>
            {canExportDocs && (
              <Button
                type="button"
                variant="pillSecondary"
                shape="pill"
                onClick={handleHeaderExportCsv}
                disabled={exportingCsv}
                title={t("doc_export_requests_csv")}
                aria-label={t("doc_export_requests_csv")}
                data-testid="export-documents-csv-btn"
                className="gap-1.5"
              >
                {exportingCsv ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-slate-600" />
                )}
                <span>{t("doc_export_csv")}</span>
              </Button>
            )}

            {canDormSettings && (
              <Button
                variant="pillSecondary"
                onClick={handleOpenPrintSettings}
                className="gap-1.5"
                data-testid="print-settings-btn"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-600" />
                <span>{t("print_settings")}</span>
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              variant="pillSecondary"
              onClick={() => setAddStudentDocOpen(true)}
              className="gap-1.5"
              data-testid="add-student-doc-btn"
            >
              <Plus className="h-3.5 w-3.5 text-slate-600" />
              <span>{t("doc_add_document")}</span>
            </Button>
            <Button
              variant="pillPrimary"
              className="gap-1.5"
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
        )}
      </div>
    </div>
  );
}
