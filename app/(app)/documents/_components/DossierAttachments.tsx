"use client";

import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierAttachments({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { t } = state;
  const isStudentVisa =
    (printableDoc.student?.residency_type || printableDoc.student?.residencyType) ===
    "STUDENT_VISA";
  const hasNewPassportFile =
    printableDoc.doc.request_type === "update_passport" &&
    Boolean(printableDoc.doc.dynamic_data?.passport_file);

  return (
    <div className="mb-8 print-avoid-break">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 bg-slate-100 p-1.5 border border-slate-300">
        {t("dossier_section_attachments")}
      </h3>
      <div className="grid grid-cols-2 gap-4">
        {/* Passport Copy */}
        <div className="print-avoid-break border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {hasNewPassportFile ? t("doc_new_passport_scan") : t("passport_scan")}
          </div>
          {hasNewPassportFile ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileDownloadUrl(printableDoc.doc.dynamic_data!.passport_file!)}
              alt={t("doc_new_passport_scan")}
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : printableDoc.student?.passport_file_id ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileDownloadUrl(printableDoc.student.passport_file_id)}
              alt={t("passport_scan")}
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : (
            <div className="h-32 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded">
              {t("dossier_no_passport_attached")}
            </div>
          )}
        </div>

        {/* Residency / Visa Copy */}
        <div className="print-avoid-break border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {isStudentVisa ? t("doc_student_visa_scan") : t("residency_scan")}
          </div>
          {printableDoc.student?.residency_file_id || printableDoc.student?.iqomah_file_id ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileDownloadUrl(
                printableDoc.student.residency_file_id || printableDoc.student.iqomah_file_id!,
              )}
              alt={t("residency_scan")}
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : (
            <div className="h-32 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded">
              {t("dossier_no_residency_attached")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
