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
  return (
    <div className="mb-8">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 bg-slate-100 p-1.5 border border-slate-300">
        2. صور المستندات الرسمية المرفقة (Attached Official Document Scans)
      </h3>
      <div className="grid grid-cols-2 gap-4">
        {/* Passport Copy */}
        <div className="border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {printableDoc.doc.request_type === "update_passport" &&
            printableDoc.doc.dynamic_data?.passport_file
              ? "صورة جواز السفر الجديد (New Passport Scan)"
              : "صورة جواز السفر (Passport Scan)"}
          </div>
          {printableDoc.doc.request_type === "update_passport" &&
          printableDoc.doc.dynamic_data?.passport_file ? (
            <img
              src={fileDownloadUrl(printableDoc.doc.dynamic_data.passport_file)}
              alt="New Passport Scan"
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : printableDoc.student?.passport_file_id ? (
            <img
              src={fileDownloadUrl(printableDoc.student.passport_file_id)}
              alt="Passport Scan"
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : (
            <div className="h-32 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded">
              لم يتم إرفاق ملف جواز السفر
            </div>
          )}
        </div>

        {/* Residency / Visa Copy */}
        <div className="border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {(printableDoc.student?.residency_type || printableDoc.student?.residencyType) ===
            "STUDENT_VISA"
              ? "صورة تأشيرة الطالب (Student Visa Scan)"
              : "صورة هوية الإقامة (Iqomah Scan)"}
          </div>
          {printableDoc.student?.residency_file_id || printableDoc.student?.iqomah_file_id ? (
            <img
              src={fileDownloadUrl(
                printableDoc.student.residency_file_id || printableDoc.student.iqomah_file_id!,
              )}
              alt="Residency Document Scan"
              className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
            />
          ) : (
            <div className="h-32 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded">
              لم يتم إرفاق ملف الإقامة / التأشيرة
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
