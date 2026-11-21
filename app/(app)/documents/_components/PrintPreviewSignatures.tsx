"use client";

import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintPreviewSignatures({ state }: { state: DocumentsPageState }) {
  const { printSignatureName, printFooterText } = state;
  return (
    <div>
      <div className="border-t-2 border-slate-800 pt-3">
        <div className="text-[9px] font-bold text-slate-800 uppercase tracking-wide mb-3 text-center">
          3. الاعتماد والتواقيع الرسمية (Official Approvals & Signatures)
        </div>
        <div className="grid grid-cols-3 gap-3 text-center text-[9px]">
          {/* Student Signature */}
          <div className="space-y-6">
            <div className="font-semibold">
              توقيع الطالب مقدم الطلب
              <span className="block text-[8px] text-slate-500 font-normal">
                (Applicant Signature)
              </span>
            </div>
            <div className="border-b border-slate-400 mx-3"></div>
            <div className="text-[8px] text-slate-600">عبدالرحمن محمد الشمري</div>
          </div>

          {/* Supervisor Signature */}
          <div className="space-y-6">
            <div className="font-semibold">
              مشرف الإسكان / شؤون الجوازات
              <span className="block text-[8px] text-slate-500 font-normal">
                (Housing Supervisor)
              </span>
            </div>
            <div className="border-b border-slate-400 mx-3"></div>
            <div className="text-[8px] font-semibold text-slate-800">
              {printSignatureName ? (
                <span>الاسم والتوقيع: {printSignatureName}</span>
              ) : (
                <span>الاسم والتوقيع: ...................................</span>
              )}
            </div>
          </div>

          {/* Official Stamp */}
          <div className="space-y-2">
            <div className="font-semibold">
              الختم الرسمي والتاريخ
              <span className="block text-[8px] text-slate-500 font-normal">(Official Stamp)</span>
            </div>
            <div className="w-14 h-14 mx-auto rounded-full border border-dashed border-slate-400 flex items-center justify-center text-[8px] text-slate-400">
              ختم الإدارة
            </div>
          </div>
        </div>
      </div>

      {/* Footer text */}
      {printFooterText && (
        <div className="mt-3 pt-1 border-t border-slate-200 text-center text-[8px] text-slate-500 italic">
          {printFooterText}
        </div>
      )}
    </div>
  );
}
