"use client";

import {
  FINAL_EXIT_PLEDGE_TEXT_AR,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierSignatures({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { systemSettings, t, lang } = state;
  const { doc, student } = printableDoc;
  const snap = doc.studentSnapshot ?? null;
  const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);
  const isFinalExit = canonical === "FINAL_EXIT_VISA";

  const studentDisplayName =
    (lang === "ar"
      ? snap?.nameAr || snap?.nameEn || student?.arabicName || student?.englishName
      : snap?.nameEn || snap?.nameAr || student?.englishName || student?.arabicName) ||
    student?.full_name ||
    doc.user_name;

  const pledgeTextAr =
    typeof doc.dynamic_data?.pledge_text_ar === "string" && doc.dynamic_data.pledge_text_ar.trim()
      ? doc.dynamic_data.pledge_text_ar
      : FINAL_EXIT_PLEDGE_TEXT_AR;

  const pledgeAcceptedAtRaw =
    typeof doc.dynamic_data?.pledge_accepted_at === "string"
      ? doc.dynamic_data.pledge_accepted_at
      : null;
  const pledgeAcceptedFormatted = pledgeAcceptedAtRaw
    ? new Date(pledgeAcceptedAtRaw).toLocaleString("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Official Arabic Ta'ahhud Block for Final Exit Visa */}
      {isFinalExit && (
        <div
          dir="rtl"
          className="print-avoid-break rounded border-2 border-slate-800 bg-slate-50/70 p-4 space-y-3 text-start"
          data-testid="dossier-final-exit-taahhud"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2">
            <h3 className="text-xs font-extrabold text-slate-900 font-arabic">
              {t("dossier_taahhud_title")}
            </h3>
            {pledgeAcceptedFormatted && (
              <div className="text-[11px] text-slate-700 flex items-center gap-1.5">
                <span className="font-semibold font-arabic">{t("dossier_taahhud_accepted_at")}:</span>
                <span dir="ltr" className="inline-block font-mono font-bold tabular-nums">
                  {pledgeAcceptedFormatted}
                </span>
              </div>
            )}
          </div>

          <p className="text-sm font-bold leading-relaxed text-slate-950 font-arabic">
            {pledgeTextAr}
          </p>

          <div className="grid grid-cols-2 gap-6 pt-6 text-xs">
            <div className="space-y-8">
              <div className="font-semibold text-slate-800 font-arabic">
                {t("full_name")}:{" "}
                <span className="font-bold">
                  {snap?.nameAr || student?.arabicName || studentDisplayName}
                </span>
              </div>
              <div className="text-[11px] text-slate-700">
                {t("doc_dir_student_id")}:{" "}
                <span dir="ltr" className="inline-block font-mono font-bold tabular-nums">
                  {snap?.universityId || student?.universityId || student?.university_id || "—"}
                </span>
              </div>
            </div>

            <div className="space-y-8 text-center">
              <div className="font-semibold text-slate-800 font-arabic">
                {t("dossier_taahhud_student_signature")}
              </div>
              <div className="border-b border-slate-500 mx-4" />
            </div>
          </div>
        </div>
      )}

      {/* Standard 3-Column Official Approvals & Signatures */}
      <div className="print-avoid-break mt-6 pt-4 border-t-2 border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-4 text-center">
          {t("dossier_section_signatures_v2")}
        </h3>
        <div className="grid grid-cols-3 gap-6 text-center text-xs">
          {/* 1. Student Signature */}
          <div className="space-y-12">
            <div className="font-semibold text-slate-800">{t("dossier_applicant_signature")}</div>
            <div className="border-b border-slate-400 mx-4" />
            <div className="text-[11px] font-medium text-slate-700">{studentDisplayName}</div>
          </div>

          {/* 2. Housing Supervisor Signature */}
          <div className="space-y-12">
            <div className="font-semibold text-slate-800">{t("dossier_supervisor_signature")}</div>
            <div className="border-b border-slate-400 mx-4" />
            <div className="text-[11px] font-medium text-slate-700">
              {systemSettings.print_signature_name ? (
                <span>
                  {t("dossier_name_and_signature")}: {systemSettings.print_signature_name}
                </span>
              ) : (
                <span>{t("dossier_name_and_signature")}: ...................................</span>
              )}
            </div>
          </div>

          {/* 3. Official Stamp */}
          <div className="space-y-4">
            <div className="font-semibold text-slate-800">{t("dossier_official_stamp")}</div>
            <div className="w-24 h-24 mx-auto rounded-full border-2 border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-400">
              {t("dossier_stamp_placeholder")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
