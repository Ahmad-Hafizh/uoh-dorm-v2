"use client";

import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DossierHeader } from "./DossierHeader";
import { DossierStudentTable } from "./DossierStudentTable";
import { DossierAttachments } from "./DossierAttachments";
import { DossierSignatures } from "./DossierSignatures";

export function PrintableDossier({ state }: { state: DocumentsPageState }) {
  const { printableDoc, isStaff, t, systemSettings } = state;
  return (
    <>
      {printableDoc && isStaff && (
        <div className="hidden print:block fixed inset-0 bg-white p-8 z-[99999] text-black">
          {/* UoH Official Letterhead (Kop Surat Custom / Standard 3-Column) */}
          <DossierHeader state={state} />

          {/* Document Reference Info */}
          <div className="flex items-center justify-between text-xs mb-4 pb-2 border-b border-slate-300">
            <div>
              <span className="font-semibold">رقم الطلب (Doc Ref):</span>{" "}
              <span className="font-mono">REQ-{printableDoc.doc.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <div>
              <span className="font-semibold">نوع الطلب (Request Type):</span>{" "}
              <span className="font-bold">{t(printableDoc.doc.request_type)}</span>
            </div>
            <div>
              <span className="font-semibold">التاريخ (Date):</span>{" "}
              <span>{new Date(printableDoc.doc.created_at).toLocaleDateString()}</span>
            </div>
            <div>
              <span className="font-semibold">الحالة (Status):</span>{" "}
              <span className="uppercase font-bold">{printableDoc.doc.status}</span>
            </div>
          </div>

          {/* Student Identity Data Table */}
          <div className="mb-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 bg-slate-100 p-1.5 border border-slate-300">
              1. بيانات الطالب والهوية (Student & Residency Data)
            </h3>
            <table className="w-full text-xs border border-slate-400 border-collapse">
              <DossierStudentTable state={state} printableDoc={printableDoc} />
            </table>
          </div>

          {/* Render Documents Side-by-side for Physical Print Verification */}
          <DossierAttachments state={state} printableDoc={printableDoc} />

          {/* Official Signature Area (Kolom Tanda Tangan Musyrif/Admin & Mahasiswa) */}
          <DossierSignatures state={state} printableDoc={printableDoc} />

          {/* Optional Footer Text */}
          {systemSettings.print_footer_text && (
            <div className="mt-8 pt-2 border-t border-slate-300 text-center text-[10px] text-slate-600 italic">
              {systemSettings.print_footer_text}
            </div>
          )}
        </div>
      )}
    </>
  );
}
