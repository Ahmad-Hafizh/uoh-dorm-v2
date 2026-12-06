"use client";

import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DossierHeader } from "./DossierHeader";
import { DossierStudentTable } from "./DossierStudentTable";
import { DossierAttachments } from "./DossierAttachments";
import { DossierSignatures } from "./DossierSignatures";

export function PrintableDossier({ state }: { state: DocumentsPageState }) {
  const { printableDoc, isStaff, t, systemSettings } = state;
  if (!printableDoc || !isStaff) return null;

  const statusKey = (printableDoc.doc.status || "").toLowerCase();

  return (
    <div
      id="dossier-print-root"
      className="hidden print:block print:static print:inset-auto print:overflow-visible bg-white p-6 text-black"
    >
      {/* UoH Official Letterhead (Custom Banner or Bilingual 3-Column) */}
      <DossierHeader state={state} />

      {/* Document Reference Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-4 pb-2 border-b border-slate-300">
        <div>
          <span className="font-semibold">{t("dossier_doc_ref")}:</span>{" "}
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            REQ-{printableDoc.doc.id.slice(0, 8).toUpperCase()}
          </span>
        </div>
        <div>
          <span className="font-semibold">{t("dossier_request_type")}:</span>{" "}
          <span className="font-bold">{t(printableDoc.doc.request_type)}</span>
        </div>
        <div>
          <span className="font-semibold">{t("dossier_date")}:</span>{" "}
          <span dir="ltr" className="inline-block tabular-nums">
            {new Date(printableDoc.doc.created_at).toLocaleDateString()}
          </span>
        </div>
        <div>
          <span className="font-semibold">{t("status")}:</span>{" "}
          <span className="font-bold">{t(statusKey)}</span>
        </div>
      </div>

      {/* Student Identity Data Table (with repeating thead across pages) */}
      <div className="mb-6">
        <table className="w-full text-xs border border-slate-400 border-collapse">
          <thead>
            <tr>
              <th
                colSpan={4}
                className="text-start text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-1.5 border-b border-slate-400"
              >
                {t("dossier_section_student")}
              </th>
            </tr>
          </thead>
          <DossierStudentTable state={state} printableDoc={printableDoc} />
        </table>
      </div>

      {/* Attached Official Document Scans */}
      <DossierAttachments state={state} printableDoc={printableDoc} />

      {/* Official Signature Area */}
      <DossierSignatures state={state} printableDoc={printableDoc} />

      {/* Optional Footer Text */}
      {systemSettings.print_footer_text && (
        <div className="print-avoid-break mt-8 pt-2 border-t border-slate-300 text-center text-[10px] text-slate-600 italic">
          {systemSettings.print_footer_text}
        </div>
      )}
    </div>
  );
}
