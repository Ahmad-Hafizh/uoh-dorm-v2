"use client";

import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DEFAULT_SYSTEM_SETTINGS } from "@/lib/print-settings";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierHeader({ state }: { state: DocumentsPageState }) {
  const { systemSettings, t } = state;
  return (
    <div className="print-avoid-break">
      {systemSettings.print_layout_style === "custom_image" &&
      systemSettings.print_letterhead_url ? (
        <div className="border-b-2 border-slate-900 pb-3 mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fileDownloadUrl(systemSettings.print_letterhead_url)}
            alt={t("print_letterhead_image")}
            className="w-full max-h-28 object-contain mx-auto"
          />
          <div className="text-center mt-2">
            <h2
              dir="rtl"
              className="text-base font-extrabold tracking-wide underline decoration-1 underline-offset-4 font-arabic"
            >
              {t("dossier_title_ar")}
            </h2>
            <div
              dir="ltr"
              className="text-[11px] font-bold text-slate-700 uppercase tracking-widest mt-0.5"
            >
              {t("dossier_title_en")}
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b-2 border-slate-900 pb-4 mb-6">
          {/* Fixed bilingual letterhead layout: Arabic right, Logo center, English left */}
          <div dir="rtl" className="flex items-center justify-between gap-4">
            {/* Arabic Header (explicit dir="rtl") */}
            <div dir="rtl" className="text-right space-y-0.5 max-w-[40%]">
              <div className="text-sm font-bold font-arabic">
                {systemSettings.print_header_title_ar ||
                  DEFAULT_SYSTEM_SETTINGS.print_header_title_ar}
              </div>
              {(
                systemSettings.print_header_subtitle_ar ||
                DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_ar ||
                ""
              )
                .split("\n")
                .filter(Boolean)
                .map((line, idx) => (
                  <div key={idx} className="text-xs font-semibold font-arabic text-slate-800">
                    {line}
                  </div>
                ))}
            </div>

            {/* Center Seal / Logo */}
            <div className="text-center px-4 shrink-0">
              {systemSettings.print_logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={fileDownloadUrl(systemSettings.print_logo_url)}
                  alt={t("print_logo_label")}
                  className="w-16 h-16 object-contain mx-auto"
                />
              ) : (
                <div className="w-16 h-16 mx-auto rounded-full border-2 border-slate-800 flex items-center justify-center font-bold text-lg text-slate-900">
                  UoH
                </div>
              )}
              <div
                dir="ltr"
                className="text-[10px] font-bold uppercase tracking-wider text-slate-700 mt-1"
              >
                University of Hail
              </div>
            </div>

            {/* English Header (explicit dir="ltr") */}
            <div dir="ltr" className="text-left space-y-0.5 max-w-[40%]">
              <div className="text-sm font-bold">
                {systemSettings.print_header_title_en ||
                  DEFAULT_SYSTEM_SETTINGS.print_header_title_en}
              </div>
              {(
                systemSettings.print_header_subtitle_en ||
                DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_en ||
                ""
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
            <h2
              dir="rtl"
              className="text-base font-extrabold tracking-wide underline decoration-1 underline-offset-4 font-arabic"
            >
              {t("dossier_title_ar")}
            </h2>
            <div
              dir="ltr"
              className="text-[11px] font-bold text-slate-700 uppercase tracking-widest mt-0.5"
            >
              {t("dossier_title_en")}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
