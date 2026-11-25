"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Paperclip, Eye } from "lucide-react";
import { FileViewButton } from "@/components/shared/FilePreview";

// ─── Attachment Pill Component ──────────────────────────────────
export function AttachmentPill({ fileId }: { fileId: string }) {
  const [meta, setMeta] = useState<{ original_filename: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .get(`/files/${encodeURIComponent(fileId)}`)
      .then((r) => {
        if (!cancelled) setMeta(r.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  const name = meta?.original_filename || "file";
  return (
    <FileViewButton
      fileId={fileId}
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs hover:border-primary/40 hover:bg-primary/5 transition-colors"
      testid={`attachment-${fileId}`}
    >
      <Paperclip className="h-3 w-3 text-primary" />
      <span className="truncate max-w-[180px]">{name}</span>
      <Eye className="h-3 w-3 text-muted-foreground" />
    </FileViewButton>
  );
}
