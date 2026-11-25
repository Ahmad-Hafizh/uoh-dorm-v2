"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Eye, Printer, ChevronDown, ChevronUp, Pencil, XCircle, Download } from "lucide-react";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentRequest } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentRowActions({
  state,
  r,
  isExpanded,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
  isExpanded: boolean;
}) {
  const {
    t,
    lang,
    isStaff,
    setDocToEdit,
    setDocToCancel,
    setExpandedDocId,
    handlePrintDossier,
    setEdit,
  } = state;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Download Finalized Letter (PDF) for Student & Staff when COMPLETED */}
      {r.status.toLowerCase() === "completed" && r.result_file_id && (
        <Button
          variant="outline"
          size="sm"
          asChild
          className="gap-1.5 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border-emerald-300 font-medium shadow-xs"
          data-testid={`download-result-btn-${r.id}`}
        >
          <a
            href={fileDownloadUrl(r.result_file_id)}
            target="_blank"
            rel="noopener noreferrer"
            download
            onClick={() =>
              toast.success(lang === "ar" ? "بدأ تحميل المستند" : "Downloading document...")
            }
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t("download_letter")}</span>
          </a>
        </Button>
      )}

      {/* Student Edit & Cancel buttons for pending requests */}
      {!isStaff && r.status.toLowerCase() === "pending" && (
        <>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-slate-700 hover:text-primary"
            onClick={() => setDocToEdit(r)}
            data-testid={`edit-doc-btn-${r.id}`}
          >
            <Pencil className="h-3.5 w-3.5 text-amber-600" />
            <span>{t("edit_request")}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
            onClick={() => setDocToCancel(r)}
            data-testid={`cancel-doc-btn-${r.id}`}
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>{t("cancel_request")}</span>
          </Button>
        </>
      )}

      {/* Staff & Admin Management Actions (Dossier View, Print, Status Update) */}
      {isStaff && (
        <>
          {/* Toggle Dossier View */}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setExpandedDocId(isExpanded ? null : r.id)}
            data-testid={`view-dossier-btn-${r.id}`}
          >
            <Eye className="h-3.5 w-3.5 text-primary" />
            <span>{t("student_dossier")}</span>
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>

          {/* Print Button */}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-slate-700 hover:text-primary"
            onClick={() => handlePrintDossier(r)}
            data-testid={`print-doc-${r.id}`}
            title={t("print_report")}
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("print_report")}</span>
          </Button>

          {/* Admin Status Update */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEdit({ ...r })}
            data-testid={`update-doc-${r.id}`}
          >
            {t("update")}
          </Button>
        </>
      )}
    </div>
  );
}
