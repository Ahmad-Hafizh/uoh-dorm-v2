"use client";

import { Button } from "@/components/ui/button";
import { FileText, CheckCircle2, Download } from "lucide-react";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentRequest } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentLetterDetails({
  state,
  r,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
}) {
  const { t } = state;
  return (
    <>
      {r.request_type === "letter_of_enrollment" && r.dynamic_data?.addressed_to && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-emerald-900 font-semibold text-xs border-b border-emerald-200 pb-2">
            <FileText className="h-4 w-4 text-emerald-700" />
            <span>{t("letter_of_enrollment")}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white/80 p-2.5 rounded border border-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-800 block">
                {t("addressed_to")}
              </span>
              <span className="text-xs font-semibold text-slate-900 mt-0.5 block">
                {r.dynamic_data.addressed_to === "Other"
                  ? r.dynamic_data.addressed_to_other || "Other"
                  : r.dynamic_data.addressed_to}
              </span>
            </div>
            <div className="bg-white/80 p-2.5 rounded border border-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-800 block">
                {t("letter_language")}
              </span>
              <span className="text-xs font-medium text-slate-900 mt-0.5 block">
                {r.dynamic_data.letter_language === "ar" ? t("arabic_lang") : t("english_lang")}
              </span>
            </div>
            <div className="bg-white/80 p-2.5 rounded border border-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-800 block">
                {t("delivery_method")}
              </span>
              <span className="text-xs font-medium text-slate-900 mt-0.5 block">
                {r.dynamic_data.delivery_method === "softcopy" ? t("softcopy") : t("hardcopy")}
              </span>
            </div>
          </div>

          {/* Finalized Letter PDF Download inside Dossier */}
          {r.result_file_id && (
            <div className="pt-2.5 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{t("upload_result_file")}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                asChild
                className="h-8 gap-1.5 text-xs text-emerald-700 hover:text-emerald-800 bg-white border-emerald-300"
              >
                <a
                  href={fileDownloadUrl(r.result_file_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t("download_letter")}</span>
                </a>
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
