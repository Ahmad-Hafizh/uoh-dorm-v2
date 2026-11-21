"use client";

import { useI18n } from "@/context/I18nContext";
import { FileText, Eye } from "lucide-react";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { FileViewButton } from "@/components/shared/FilePreview";

// ─── Document Preview Card (Passport & Residency Render) ─────────
export function DocumentPreviewCard({
  fileId,
  title,
  subtitle,
}: {
  fileId: string | null;
  title: string;
  subtitle?: string;
}) {
  const { t } = useI18n();

  return (
    <div className="border border-slate-200 rounded-lg p-3 bg-white shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
        <div>
          <span className="text-xs font-bold text-slate-800 block truncate">{title}</span>
          {subtitle && (
            <span className="text-[11px] font-mono text-muted-foreground block truncate">
              {subtitle}
            </span>
          )}
        </div>
        {fileId && (
          <FileViewButton
            fileId={fileId}
            className="text-[11px] text-primary hover:underline flex items-center gap-1 shrink-0"
          >
            <Eye className="h-3 w-3" />
            <span>{t("view")}</span>
          </FileViewButton>
        )}
      </div>

      <div className="flex-1 flex items-center justify-center min-h-[160px] bg-slate-50/80 rounded-md overflow-hidden border border-slate-100 p-2">
        {fileId ? (
          <FileViewButton fileId={fileId} className="w-full h-full">
            <div className="relative group w-full h-full flex items-center justify-center cursor-pointer">
              <img
                src={fileDownloadUrl(fileId)}
                alt={title}
                className="max-h-40 max-w-full object-contain rounded transition-transform group-hover:scale-105"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded transition-opacity text-white text-xs font-semibold gap-1.5">
                <Eye className="h-4 w-4" />
                {t("view")}
              </div>
            </div>
          </FileViewButton>
        ) : (
          <div className="text-center p-4 text-xs text-muted-foreground">
            <FileText className="h-6 w-6 mx-auto mb-1 opacity-40" />
            {t("no_data")}
          </div>
        )}
      </div>
    </div>
  );
}
