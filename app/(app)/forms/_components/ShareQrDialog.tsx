"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Maximize2, Share2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

function qrFileName(title: string) {
  return (title.trim().replace(/[\\/:*?"<>|]+/g, "").slice(0, 60) || "uoh-form") + "-qr.png";
}

/** Share dialog with QR code, copy link, download, open form, and fullscreen projector modal. */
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

  const link =
    typeof window !== "undefined" ? `${window.location.origin}/f/${formId}` : `/f/${formId}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(link, { width: 640, margin: 1 })
      .then(setQr)
      .catch(() => {});
  }, [open, link]);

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
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[440px] overflow-x-hidden rounded-card p-5 sm:p-6">
          <div className="flex w-full min-w-0 flex-col gap-4">
            <DialogHeader className="min-w-0 px-8 text-center sm:text-center">
              <DialogTitle className="leading-snug text-slate-900">
                {t("form_share_title")}
              </DialogTitle>
              <DialogDescription className="truncate">
                {title || t("form_share_desc")}
              </DialogDescription>
            </DialogHeader>

            {draft && (
              <Alert variant="warning" size="slim" className="min-w-0">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  {t("form_draft_share_note")}
                </AlertDescription>
              </Alert>
            )}

            <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-border-subtle bg-white p-4 shadow-control">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="QR Code"
                  className="h-44 w-44 sm:h-48 sm:w-48 [image-rendering:pixelated]"
                />
              ) : (
                <Skeleton className="h-44 w-44 sm:h-48 sm:w-48 rounded-xl" />
              )}
            </div>

            <div className="flex w-full min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 ps-3.5 pe-1.5 py-1.5">
              <code
                dir="ltr"
                title={link}
                className="min-w-0 flex-1 truncate text-start font-mono text-xs text-slate-700 select-all"
              >
                {link}
              </code>
              <Button
                type="button"
                variant="pillSecondary"
                size="sm"
                shape="pill"
                onClick={copyLink}
                className="shrink-0 gap-1.5"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? t("form_copied") : t("form_copy_link")}</span>
              </Button>
            </div>

            <div className="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="pillSecondary"
                shape="pill"
                disabled={!qr}
                onClick={() => setFullscreen(true)}
                className="w-full min-w-0 justify-center"
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t("form_fullscreen_qr")}</span>
              </Button>
              <Button
                variant="pillSecondary"
                shape="pill"
                asChild
                className={
                  qr
                    ? "w-full min-w-0 justify-center"
                    : "w-full min-w-0 justify-center pointer-events-none opacity-50"
                }
              >
                <a href={qr || undefined} download={qrFileName(title)} aria-disabled={!qr}>
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t("form_download_qr")}</span>
                </a>
              </Button>
              <Button
                variant="pillSecondary"
                shape="pill"
                asChild
                className="w-full min-w-0 justify-center"
              >
                <a href={`/f/${formId}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 rtl-flip" />
                  <span className="truncate">{t("form_open_public_link")}</span>
                </a>
              </Button>
              <Button
                type="button"
                variant="pillPrimary"
                shape="pill"
                onClick={shareNative}
                className="w-full min-w-0 justify-center"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t("form_share_native")}</span>
              </Button>
            </div>

            <p className="m-0 text-center text-[11px] text-slate-400">
              {t("form_share_helper")}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={fullscreen && Boolean(qr)} onOpenChange={setFullscreen}>
        <DialogContent className="max-w-2xl overflow-x-hidden rounded-card p-5 sm:p-8 text-center">
          <div className="flex w-full min-w-0 flex-col items-center gap-4">
            <DialogHeader className="w-full min-w-0 items-center space-y-2 px-8 text-center sm:text-center">
              <div className="flex items-center justify-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/uoh-crest.png" alt="UoH" className="h-9 w-9 shrink-0 object-contain" />
                <span className="text-base font-bold text-primary">{t("app_name")}</span>
              </div>
              <DialogTitle className="max-w-[28ch] text-center text-xl sm:text-3xl font-bold leading-snug text-slate-900">
                {title}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {t("form_fullscreen_qr_desc")}
              </DialogDescription>
            </DialogHeader>

            <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-border-subtle bg-white p-3 shadow-control">
              {qr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="QR Code"
                  className="aspect-square w-[min(70vw,48vh)] max-w-[360px] [image-rendering:pixelated]"
                />
              )}
            </div>

            <p
              dir="ltr"
              className="w-full max-w-full break-all font-mono text-xs sm:text-sm text-slate-500"
            >
              {link}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
