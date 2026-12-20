"use client";
import axios from "axios";
import { useState, useEffect } from "react";
import imageCompression from "browser-image-compression";
import { api, API, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Upload, FileText, X, Eye, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import { FileViewButton } from "@/components/shared/FilePreview";

const MAX_IMAGE_PRE_COMPRESS_BYTES = 25 * 1024 * 1024; // 25 MB pre-compression safety cap
const MAX_FINAL_UPLOAD_BYTES = Math.floor(4.5 * 1024 * 1024); // 4.5 MB Netlify-safe final cap
const MAX_SCHEDULE_BYTES = 2 * 1024 * 1024; // 2 MB schedule PDF cap
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const HEIC_EXT_RE = /\.(heic|heif)$/i;

function normalizeImageFilename(originalName: string, mimeType: string): string {
  const ext = mimeType === "image/png" ? ".png" : ".jpg";
  if (!originalName) return `upload-${Date.now()}${ext}`;
  const replaced = originalName.replace(IMAGE_EXT_RE, ext);
  return replaced.endsWith(ext) ? replaced : `${replaced}${ext}`;
}

export function fileDownloadUrl(fileId: string) {
  return `${API}/files/${encodeURIComponent(fileId)}/download`;
}

export interface FileMeta {
  id: string;
  original_filename: string;
  content_type: string;
  size: number;
}
export default function FileUpload({
  kind = "general",
  value,
  onChange,
  label,
  accept = "image/*,.pdf",
  variant = "default",
}: {
  kind?: string;
  value: string | null;
  onChange?(id: string | null): void;
  label?: string;
  accept?: string;
  variant?: "default" | "pill";
}) {
  const { t } = useI18n();
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [uploading, setUploading] = useState(false);
  const [phase, setPhase] = useState(""); // "compressing" | "uploading" | ""

  useEffect(() => {
    let cancelled = false;
    if (value) {
      if (meta?.id === value) return;
      api
        .get(`/files/${encodeURIComponent(value)}`)
        .then((r) => {
          if (!cancelled) setMeta(r.data);
        })
        .catch(() => {
          if (!cancelled) setMeta(null);
        });
    } else {
      setMeta(null);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line
  }, [value]);

  const onSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    let file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || lowerName.endsWith(".pdf");
    const isHeic =
      file.type === "image/heic" ||
      file.type === "image/heif" ||
      HEIC_EXT_RE.test(lowerName);
    const isImage = !isPdf && (file.type.startsWith("image/") || IMAGE_EXT_RE.test(lowerName));
    const finalCap = kind === "schedule" ? MAX_SCHEDULE_BYTES : MAX_FINAL_UPLOAD_BYTES;
    const originalName = file.name;

    if (isPdf) {
      if (file.size > finalCap) {
        toast.error(
          t(kind === "schedule" ? "file_too_large_schedule" : "file_too_large_pdf"),
        );
        e.target.value = "";
        return;
      }
    } else if (isImage) {
      if (file.size > MAX_IMAGE_PRE_COMPRESS_BYTES) {
        toast.error(t("file_too_large_image_pre"));
        e.target.value = "";
        return;
      }
    } else if (file.size > finalCap) {
      toast.error(
        t(kind === "schedule" ? "file_too_large_schedule" : "file_too_large_4_5mb"),
      );
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      let outName = originalName || `upload-${Date.now()}.jpg`;

      // Client-side compression + EXIF rotation for images (never PDFs)
      if (isImage) {
        setPhase("compressing");
        const isPng = file.type === "image/png" || /\.png$/i.test(lowerName);
        const outputType = isPng ? "image/png" : "image/jpeg";
        const baseOptions = {
          maxSizeMB: 0.5,
          maxWidthOrHeight: 1920,
          fileType: outputType,
          initialQuality: 0.85,
        };
        let compressed: File | null = null;
        try {
          compressed = await imageCompression(file, { ...baseOptions, useWebWorker: true });
        } catch {
          try {
            compressed = await imageCompression(file, { ...baseOptions, useWebWorker: false });
          } catch (fallbackErr) {
            console.warn("image compression failed", fallbackErr);
          }
        }

        if (compressed) {
          file = compressed;
          outName = normalizeImageFilename(originalName, outputType);
        } else if (isHeic) {
          toast.error(t("file_heic_unsupported"));
          return;
        }
      }

      // Enforce final Netlify-safe size cap after compression
      if (file.size > finalCap) {
        toast.error(
          t(kind === "schedule" ? "file_too_large_schedule" : "file_too_large_4_5mb"),
        );
        return;
      }

      setPhase("uploading");
      const fd = new FormData();
      fd.append("file", file, outName);
      fd.append("kind", kind);
      const { data } = await api.post("/files/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30_000,
      });
      setMeta(data);
      onChange?.(data.id);
      toast.success(t("upload") + " ✓");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (err.code === "ECONNABORTED" || status === 504) {
          toast.error(t("upload_timeout_error"));
        } else if (status === 413) {
          toast.error(
            t(kind === "schedule" ? "file_too_large_schedule" : "file_too_large_4_5mb"),
          );
        } else if (!err.response) {
          toast.error(t("upload_network_error"));
        } else {
          const respData = err.response.data;
          const detail =
            respData && typeof respData === "object" && "detail" in respData
              ? (respData as { detail?: unknown }).detail
              : undefined;
          toast.error(formatApiError(detail, t("something_went_wrong")));
        }
      } else {
        toast.error(t("something_went_wrong"));
      }
    } finally {
      setUploading(false);
      setPhase("");
      e.target.value = "";
    }
  };

  const clear = () => {
    setMeta(null);
    onChange && onChange(null);
  };

  if (meta) {
    if (variant === "pill") {
      return (
        <div
          className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 text-xs"
          data-testid={`file-preview-${kind}`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="max-w-[9rem] truncate font-medium text-slate-700">
            {meta.original_filename}
          </span>
          <FileViewButton
            fileId={meta.id}
            className="grid h-6 w-6 place-items-center rounded-full text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            testid={`file-view-${kind}`}
          >
            <Eye className="h-3 w-3" />
          </FileViewButton>
          <button
            type="button"
            onClick={clear}
            aria-label={t("remove")}
            data-testid={`file-remove-${kind}`}
            className="grid h-6 w-6 place-items-center rounded-full text-rose-600 hover:bg-rose-50"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      );
    }

    return (
      <div
        className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5"
        data-testid={`file-preview-${kind}`}
      >
        <FileText className="h-4 w-4 text-primary shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium truncate">{meta.original_filename}</div>
          <div className="type-meta text-muted-foreground tabular-nums">
            {Math.max(1, Math.round(meta.size / 1024))} KB
          </div>
        </div>
        <FileViewButton
          fileId={meta.id}
          className="h-8 w-8 grid place-items-center rounded-md hover:bg-slate-200/70 text-slate-600"
          testid={`file-view-${kind}`}
        >
          <Eye className="h-3.5 w-3.5" />
        </FileViewButton>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 w-8 p-0 text-destructive"
          onClick={clear}
          data-testid={`file-remove-${kind}`}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <label
        className={`inline-flex h-9 sm:h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 sm:px-3 type-action font-semibold text-slate-700 transition-colors ${
          uploading ? "cursor-wait opacity-60" : "hover:bg-slate-100 hover:text-slate-900"
        }`}
        data-testid={`file-drop-${kind}`}
      >
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
        ) : (
          <Paperclip className="h-3.5 w-3.5 text-slate-500" />
        )}
        <span>
          {uploading
            ? phase === "compressing"
              ? t("compressing")
              : t("uploading")
            : label || t("complaints_attach_file")}
        </span>
        <input
          type="file"
          className="hidden"
          onChange={onSelect}
          disabled={uploading}
          accept={accept}
          data-testid={`file-input-${kind}`}
        />
      </label>
    );
  }

  return (
    <label
      className={`flex items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50/60 p-3 text-sm cursor-pointer transition-colors ${
        uploading ? "opacity-60 cursor-wait" : "hover:bg-slate-100 hover:border-primary/40"
      }`}
      data-testid={`file-drop-${kind}`}
    >
      <Upload className="h-4 w-4 text-muted-foreground" />
      <span className="text-muted-foreground">
        {uploading
          ? phase === "compressing"
            ? t("compressing")
            : phase === "uploading"
              ? t("uploading")
              : <Loader2 className="h-4 w-4 animate-spin" />
          : label || t("upload")}
      </span>
      <input
        type="file"
        className="hidden"
        onChange={onSelect}
        disabled={uploading}
        accept={accept}
        data-testid={`file-input-${kind}`}
      />
    </label>
  );
}
