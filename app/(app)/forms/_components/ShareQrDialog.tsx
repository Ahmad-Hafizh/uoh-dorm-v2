"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { FormSheet } from "./FormPrimitives";
import { Check, Copy, Download, Maximize2, Share2, X } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

function qrFileName(title: string) {
  return (title.trim().replace(/[\\/:*?"<>|]+/g, "").slice(0, 60) || "uoh-form") + "-qr.png";
}

/** Exact UOH Form "Scan QR and share" bottom sheet + fullscreen projector view. */
export function ShareQrDialog({
  open,
  onOpenChange,
  formId,
  title,
  draft,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formId: string;
  title: string;
  draft: boolean;
}) {
  const { t } = useI18n();
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const link = typeof window !== "undefined" ? `${window.location.origin}/f/${formId}` : `/f/${formId}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(link, { width: 640, margin: 1 })
      .then(setQr)
      .catch(() => {});
  }, [open, link]);

  if (!open) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function shareNative() {
    try {
      if (navigator.share) {
        const file = qr
          ? new File([await (await fetch(qr)).blob()], qrFileName(title), { type: "image/png" })
          : null;
        const withFile = { title, url: link, files: file ? [file] : [] };
        await navigator.share(
          file && navigator.canShare?.(withFile) ? withFile : { title, url: link },
        );
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    await copyLink();
  }

  return (
    <>
      <FormSheet onClose={() => onOpenChange(false)} labelledBy="share-qr-title">
        <h2 id="share-qr-title" className="mb-1 text-center text-xl font-bold text-[#242427]">
          {t("form_share_title")}
        </h2>
        <p className="mb-4 truncate text-center text-[13px] text-[#77777f]">{title}</p>

        {draft && (
          <p className="mb-4 rounded-xl bg-[#fffbe2] px-4 py-2.5 text-center text-xs text-[#7a6500]">
            {t("form_draft_share_note")}
          </p>
        )}

        <div className="mx-auto aspect-square w-full max-w-[205px] grid place-items-center">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR Code" className="h-full w-full [image-rendering:pixelated]" />
          ) : (
            <div className="h-full w-full rounded-xl bg-[#efeff0] animate-pulse" />
          )}
        </div>

        <div className="mt-4 flex min-h-12 items-center gap-2 rounded-xl bg-[#f7f7f7] ps-4 pe-1">
          <span dir="ltr" className="min-w-0 flex-1 truncate text-start text-sm font-semibold text-[#242427]">
            {link}
          </span>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium text-[#242427] hover:bg-black/5"
          >
            {copied ? <Check className="h-4 w-4 text-[#329a62]" /> : <Copy className="h-4 w-4" />}
            {copied ? t("form_copied") : t("form_copy_link")}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!qr}
            onClick={() => setFullscreen(true)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5 disabled:opacity-50"
          >
            <Maximize2 className="h-4 w-4" />
            {t("form_fullscreen_qr")}
          </button>
          <a
            href={qr || undefined}
            download={qrFileName(title)}
            aria-disabled={!qr}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5 ${
              qr ? "" : "pointer-events-none opacity-50"
            }`}
          >
            <Download className="h-4 w-4" />
            {t("form_download_qr")}
          </a>
        </div>

        <button
          type="button"
          onClick={shareNative}
          className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] text-[15px] font-semibold text-white hover:bg-[#0864fc]/90"
        >
          <Share2 className="h-4 w-4" />
          {t("form_share_native")}
        </button>
      </FormSheet>

      {fullscreen && qr && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[2600] flex flex-col items-center justify-center gap-6 bg-white p-6"
        >
          <button
            type="button"
            aria-label={t("close")}
            onClick={() => setFullscreen(false)}
            className="absolute end-5 top-5 h-12 w-12 rounded-full bg-[#f7f7f7] text-[#242427] grid place-items-center hover:bg-[#efeff0]"
          >
            <X className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uoh-crest.png" alt="UoH" className="h-9 w-9 object-contain" />
            <span className="text-lg font-bold text-[#003b9e]">{t("app_name")}</span>
          </div>
          <h2 className="max-w-[24ch] text-center text-[clamp(24px,4vw,44px)] font-bold text-[#242427]">
            {title}
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="QR Code"
            className="aspect-square w-[min(80vw,60vh)] [image-rendering:pixelated]"
          />
          <p dir="ltr" className="text-sm font-mono text-[#77777f]">
            {link}
          </p>
        </div>
      )}
    </>
  );
}
