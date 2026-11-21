"use client";

import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierHeader({ state }: { state: DocumentsPageState }) {
  const { systemSettings } = state;
  return (
    <>
      {systemSettings.print_layout_style === "custom_image" &&
      systemSettings.print_letterhead_url ? (
        <div className="border-b-2 border-slate-900 pb-3 mb-6">
          <img
            src={fileDownloadUrl(systemSettings.print_letterhead_url)}
            alt="University Letterhead"
            className="w-full max-h-28 object-contain mx-auto"
          />
          <div className="text-center mt-2">
            <h2 className="text-base font-extrabold uppercase tracking-wide underline decoration-1 underline-offset-4">
              استمارة طلب وثيقة وبيانات الإقامة والجوازات
            </h2>
            <div className="text-[11px] font-bold text-slate-700 uppercase tracking-widest mt-0.5">
              Official Document & Immigration Request Dossier
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b-2 border-slate-900 pb-4 mb-6">
          <div className="flex items-center justify-between gap-4">
            {/* Arabic Header */}
            <div className="text-right space-y-0.5 max-w-[40%]">
              <div className="text-sm font-bold font-arabic">
                {systemSettings.print_header_title_ar || "المملكة العربية السعودية"}
              </div>
              {(
                systemSettings.print_header_subtitle_ar ||
                "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي"
              )
                .split("\n")
                .filter(Boolean)
                .map((line, idx) => (
                  <div key={idx} className="text-xs font-semibold font-arabic text-slate-800">
                    {line}
                  </div>
                ))}
            </div>

            {/* Center Seal / Logo Placeholder */}
            <div className="text-center px-4 shrink-0">
              {systemSettings.print_logo_url ? (
                <img
                  src={fileDownloadUrl(systemSettings.print_logo_url)}
                  alt="University Logo"
                  className="w-16 h-16 object-contain mx-auto"
                />
              ) : (
                <div className="w-16 h-16 mx-auto rounded-full border-2 border-slate-800 flex items-center justify-center font-bold text-lg text-slate-900">
                  UoH
                </div>
              )}
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700 mt-1">
                University of Hail
              </div>
            </div>

            {/* English Header */}
            <div className="text-left space-y-0.5 max-w-[40%]">
              <div className="text-sm font-bold">
                {systemSettings.print_header_title_en || "Kingdom of Saudi Arabia"}
              </div>
              {(
                systemSettings.print_header_subtitle_en ||
                "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin"
              )
                .split("\n")
                .filter(Boolean)
                .map((line, idx) => (
                  <div key={idx} className="text-xs font-semibold text-slate-800">
                    {line}
                  </div>
                ))}
            </div>
          </div>

          <div className="text-center mt-4">
            <h2 className="text-base font-extrabold uppercase tracking-wide underline decoration-1 underline-offset-4">
              استمارة طلب وثيقة وبيانات الإقامة والجوازات
            </h2>
            <div className="text-[11px] font-bold text-slate-700 uppercase tracking-widest mt-0.5">
              Official Document & Immigration Request Dossier
            </div>
          </div>
        </div>
      )}
    </>
  );
}
