"use client";

import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierSignatures({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { systemSettings } = state;
  return (
    <div className="mt-8 pt-4 border-t-2 border-slate-800">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-4 text-center">
        3. الاعتماد والتواقيع الرسمية (Official Approvals & Signatures)
      </h3>
      <div className="grid grid-cols-3 gap-6 text-center text-xs">
        {/* 1. Student Signature */}
        <div className="space-y-12">
          <div className="font-semibold text-slate-800">
            توقيع الطالب مقدم الطلب
            <span className="block text-[10px] text-slate-600 font-normal">
              (Applicant Student Signature)
            </span>
          </div>
          <div className="border-b border-slate-400 mx-4"></div>
          <div className="text-[11px] font-medium text-slate-700">
            {printableDoc.student?.arabicName ||
              printableDoc.student?.englishName ||
              printableDoc.doc.user_name}
          </div>
        </div>

        {/* 2. Housing Supervisor Signature */}
        <div className="space-y-12">
          <div className="font-semibold text-slate-800">
            مشرف الإسكان / شؤون الجوازات
            <span className="block text-[10px] text-slate-600 font-normal">
              (Housing / Immigration Supervisor)
            </span>
          </div>
          <div className="border-b border-slate-400 mx-4"></div>
          <div className="text-[11px] font-medium text-slate-700">
            {systemSettings.print_signature_name ? (
              <span>الاسم والتوقيع: {systemSettings.print_signature_name}</span>
            ) : (
              <span>الاسم والتوقيع: ...................................</span>
            )}
          </div>
        </div>

        {/* 3. Official Stamp */}
        <div className="space-y-4">
          <div className="font-semibold text-slate-800">
            الختم الرسمي والتاريخ
            <span className="block text-[10px] text-slate-600 font-normal">
              (Official Stamp & Date)
            </span>
          </div>
          <div className="w-24 h-24 mx-auto rounded-full border-2 border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-400">
            ختم الإدارة
          </div>
        </div>
      </div>
    </div>
  );
}
