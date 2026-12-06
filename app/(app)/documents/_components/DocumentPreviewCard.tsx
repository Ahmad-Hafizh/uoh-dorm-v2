"use client";

import { useI18n } from "@/context/I18nContext";
import { FileText, Eye } from "lucide-react";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { FileViewButton } from "@/components/shared/FilePreview";
import { EmptyState } from "@/components/shared/EmptyState";

// ─── Document Preview Card (Passport & Residency Render) ─────────
export function DocumentPreviewCard({
  fileId,
  title,
  subtitle,
  subtitleLtrValue,
}: {
  fileId: string | null;
  title: string;
  subtitle?: string;
  subtitleLtrValue?: string;
}) {
  const { t } = useI18n();

  return (
    <div className="border border-slate-200 rounded-2xl p-3.5 bg-white shadow-control flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
        <div className="min-w-0">
          <span className="text-xs font-bold text-slate-800 block truncate">{title}</span>
          {subtitleLtrValue ? (
            <span className="text-[11px] text-muted-foreground block truncate">
              {t("doc_no_prefix")}{" "}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {subtitleLtrValue}
              </span>
            </span>
          ) : (
            subtitle && (
              <span className="text-[11px] font-mono text-muted-foreground block truncate">
                {subtitle}
              </span>
            )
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

      <div className="flex-1 flex items-center justify-center min-h-[160px] bg-slate-50/80 rounded-xl overflow-hidden border border-slate-100 p-2">
        {fileId ? (
          <FileViewButton fileId={fileId} className="w-full h-full">
            <div className="relative group w-full h-full flex items-center justify-center cursor-pointer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fileDownloadUrl(fileId)}
                alt={title}
                className="max-h-40 max-w-full object-contain rounded transition-transform group-hover:scale-105"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded transition-opacity text-white text-xs font-semibold gap-1.5">
                <Eye className="h-4 w-4" />
                <span>{t("view")}</span>
              </div>
            </div>
          </FileViewButton>
        ) : (
          <EmptyState
            icon={FileText}
            title={t("no_data")}
            compact
            className="w-full border-0 bg-transparent py-4"
          />
        )}
      </div>
    </div>
  );
}
