"use client";

import {
  SERVICE_CATEGORIES,
  getServiceMeta,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentDynamicDetails } from "./DocumentDynamicDetails";
import { DossierHeader } from "./DossierHeader";
import { DossierStudentTable } from "./DossierStudentTable";
import { DossierAttachments } from "./DossierAttachments";
import { DossierSignatures } from "./DossierSignatures";

export function PrintableDossier({ state }: { state: DocumentsPageState }) {
  const { printableDoc, isStaff, t, lang, systemSettings } = state;
  if (!printableDoc || !isStaff) return null;

  const { doc, student } = printableDoc;
  const statusKey = (doc.status || "").toLowerCase();
  const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);
  const category = (
    doc.documentType?.category ||
    getServiceMeta(canonical)?.category ||
    "GENERAL"
  ).toUpperCase();
  const catMeta = SERVICE_CATEGORIES.find((c) => c.key === category);
  const categoryLabel = catMeta ? t(catMeta.i18nKey) : category;
  const requestLabel =
    (lang === "ar" ? doc.documentType?.nameAr || doc.documentType?.nameEn : doc.documentType?.nameEn) ||
    t(doc.request_type);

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
            REQ-{doc.id.slice(0, 8).toUpperCase()}
          </span>
        </div>
        <div>
          <span className="font-semibold">{t("dossier_category")}:</span>{" "}
          <span className="font-semibold">{categoryLabel}</span>
        </div>
        <div>
          <span className="font-semibold">{t("dossier_request_type")}:</span>{" "}
          <span className="font-bold">{requestLabel}</span>
        </div>
        <div>
          <span className="font-semibold">{t("dossier_date")}:</span>{" "}
          <span dir="ltr" className="inline-block tabular-nums">
            {new Date(doc.created_at).toLocaleDateString(
              lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US",
            )}
          </span>
        </div>
        <div>
          <span className="font-semibold">{t("status")}:</span>{" "}
          <span className="font-bold">{t(statusKey)}</span>
        </div>
      </div>

      {/* 1. Student Identity Data Table (with repeating thead across pages) */}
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

      {/* 2. Service Request Details (All 19 Services + Notes) */}
      <DocumentDynamicDetails doc={doc} student={student} variant="print" />

      {/* 3. Attached Official Identity & Request Attachments */}
      <DossierAttachments state={state} printableDoc={printableDoc} />

      {/* 4. Official Arabic Ta'ahhud (for Final Exit) & Signatures */}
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
