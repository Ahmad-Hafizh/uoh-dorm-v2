"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Eye, Image as ImageIcon, Loader2, Settings, Sliders, Type } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { DEFAULT_SYSTEM_SETTINGS, type SystemSettingData } from "@/lib/print-settings";
import FileUpload, { fileDownloadUrl } from "@/components/shared/FileUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function resolveAssetUrl(ref: string | null | undefined): string | null {
  if (!ref) return null;
  return ref.startsWith("http://") || ref.startsWith("https://") ? ref : fileDownloadUrl(ref);
}

/**
 * Reusable global print letterhead & signature settings dialog backed by `/api/settings/system`.
 * Shared across print-enabled modules (`/students`, `/documents`, etc.).
 */
export function PrintSettingsDialog({
  open,
  onOpenChange,
  initialSettings,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSettings: SystemSettingData;
  onSaved?: (updated: SystemSettingData) => void;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<"editor" | "preview">("editor");
  const [saving, setSaving] = useState(false);

  const [layoutStyle, setLayoutStyle] = useState<"standard" | "custom_image">(
    (initialSettings.print_layout_style as "standard" | "custom_image") || "standard",
  );
  const [letterheadUrl, setLetterheadUrl] = useState<string | null>(
    initialSettings.print_letterhead_url ?? null,
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(initialSettings.print_logo_url ?? null);
  const [headerTitleAr, setHeaderTitleAr] = useState(
    initialSettings.print_header_title_ar ?? DEFAULT_SYSTEM_SETTINGS.print_header_title_ar ?? "",
  );
  const [headerSubtitleAr, setHeaderSubtitleAr] = useState(
    initialSettings.print_header_subtitle_ar ??
      DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_ar ??
      "",
  );
  const [headerTitleEn, setHeaderTitleEn] = useState(
    initialSettings.print_header_title_en ?? DEFAULT_SYSTEM_SETTINGS.print_header_title_en ?? "",
  );
  const [headerSubtitleEn, setHeaderSubtitleEn] = useState(
    initialSettings.print_header_subtitle_en ??
      DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_en ??
      "",
  );
  const [signatureName, setSignatureName] = useState(
    initialSettings.print_signature_name ?? DEFAULT_SYSTEM_SETTINGS.print_signature_name ?? "",
  );
  const [footerText, setFooterText] = useState(initialSettings.print_footer_text ?? "");

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        print_layout_style: layoutStyle,
        print_letterhead_url: letterheadUrl,
        print_logo_url: logoUrl,
        print_header_title_ar: headerTitleAr,
        print_header_subtitle_ar: headerSubtitleAr,
        print_header_title_en: headerTitleEn,
        print_header_subtitle_en: headerSubtitleEn,
        print_signature_name: signatureName,
        print_footer_text: footerText.trim() || null,
      };
      const { data } = await api.patch<SystemSettingData>("/settings/system", payload);
      toast.success(t("print_settings_saved"));
      onSaved?.(data);
      onOpenChange(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  const resolvedLetterhead = resolveAssetUrl(letterheadUrl);
  const resolvedLogo = resolveAssetUrl(logoUrl);

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent
        className="sm:max-w-[680px] p-0 gap-0 flex flex-col max-h-[90dvh] overflow-hidden"
        data-testid="inline-print-settings-dialog"
      >
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "editor" | "preview")}
          className="flex flex-1 flex-col min-h-0 overflow-hidden"
        >
          {/* Sticky Header */}
          <div className="shrink-0 border-b border-border-subtle bg-white px-5 pt-5 pb-4 sm:px-6">
            <DialogHeader className="text-start">
              <div className="flex items-start gap-3 pe-8">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <DialogTitle className="text-base sm:text-lg font-semibold text-slate-900">
                    {t("print_settings")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    {t("print_settings_desc")}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <TabsList variant="pill" className="mt-4 grid w-full grid-cols-2">
              <TabsTrigger
                value="editor"
                className="h-9 sm:h-8 w-full"
                data-testid="tab-editor-trigger"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>{t("tab_editor")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="preview"
                className="h-9 sm:h-8 w-full"
                data-testid="tab-preview-trigger"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{t("tab_preview")}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-6 min-w-0">
            <TabsContent
              value="editor"
              className="mt-0 space-y-5 min-w-0 w-full focus-visible:ring-0"
              data-testid="tab-editor-content"
            >
              {/* 1. Header Layout Style Selector */}
              <div className="space-y-2.5 min-w-0 w-full">
                <Label className="text-xs font-semibold text-slate-700">
                  {t("print_header_type")}
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full min-w-0">
                  <button
                    type="button"
                    aria-pressed={layoutStyle === "standard"}
                    onClick={() => setLayoutStyle("standard")}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-start transition-all min-w-0 w-full ${
                      layoutStyle === "standard"
                        ? "border-primary bg-blue-50/40 ring-1 ring-primary/20"
                        : "border-border-subtle bg-white hover:border-slate-300 hover:bg-slate-50/50"
                    }`}
                  >
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
                        layoutStyle === "standard"
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Type className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        {t("print_style_standard")}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {t("print_style_standard_desc")}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={layoutStyle === "custom_image"}
                    onClick={() => setLayoutStyle("custom_image")}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-start transition-all min-w-0 w-full ${
                      layoutStyle === "custom_image"
                        ? "border-primary bg-blue-50/40 ring-1 ring-primary/20"
                        : "border-border-subtle bg-white hover:border-slate-300 hover:bg-slate-50/50"
                    }`}
                  >
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
                        layoutStyle === "custom_image"
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <ImageIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        {t("print_style_custom_image")}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {t("print_style_custom_image_desc")}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* 2. Letterhead Content Section */}
              {layoutStyle === "custom_image" ? (
                <div className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 sm:p-5 space-y-3 w-full min-w-0">
                  <div className="space-y-1.5 w-full min-w-0">
                    <Label className="text-xs font-semibold text-slate-700">
                      {t("print_letterhead_image")}
                    </Label>
                    <div className="w-full min-w-0">
                      <FileUpload
                        kind="letterhead"
                        value={letterheadUrl}
                        onChange={(fid) => setLetterheadUrl(fid)}
                        accept="image/*"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 sm:p-5 space-y-4 w-full min-w-0">
                  <div className="space-y-1.5 w-full min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        {t("print_logo_label")}
                      </Label>
                      <span className="text-[11px] text-slate-500">{t("print_logo_hint")}</span>
                    </div>
                    <div className="w-full min-w-0">
                      <FileUpload
                        kind="logo"
                        value={logoUrl}
                        onChange={(fid) => setLogoUrl(fid)}
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full min-w-0">
                    {/* Arabic Column */}
                    <div className="space-y-3 w-full min-w-0">
                      <div className="space-y-1.5 w-full min-w-0">
                        <Label className="text-xs font-semibold text-slate-700">
                          {t("print_header_line1_ar")}
                        </Label>
                        <Input
                          dir="rtl"
                          value={headerTitleAr}
                          onChange={(e) => setHeaderTitleAr(e.target.value)}
                          placeholder={DEFAULT_SYSTEM_SETTINGS.print_header_title_ar ?? ""}
                          className="bg-white w-full min-w-0 font-arabic"
                        />
                      </div>
                      <div className="space-y-1.5 w-full min-w-0">
                        <Label className="text-xs font-semibold text-slate-700">
                          {t("print_institution_lines_ar")}
                        </Label>
                        <Textarea
                          dir="rtl"
                          rows={3}
                          value={headerSubtitleAr}
                          onChange={(e) => setHeaderSubtitleAr(e.target.value)}
                          placeholder={DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_ar ?? ""}
                          className="bg-white w-full min-w-0 resize-none font-arabic leading-relaxed"
                        />
                      </div>
                    </div>

                    {/* English Column */}
                    <div className="space-y-3 w-full min-w-0">
                      <div className="space-y-1.5 w-full min-w-0">
                        <Label className="text-xs font-semibold text-slate-700">
                          {t("print_header_line1_en")}
                        </Label>
                        <Input
                          dir="ltr"
                          value={headerTitleEn}
                          onChange={(e) => setHeaderTitleEn(e.target.value)}
                          placeholder={DEFAULT_SYSTEM_SETTINGS.print_header_title_en ?? ""}
                          className="bg-white w-full min-w-0"
                        />
                      </div>
                      <div className="space-y-1.5 w-full min-w-0">
                        <Label className="text-xs font-semibold text-slate-700">
                          {t("print_institution_lines_en")}
                        </Label>
                        <Textarea
                          dir="ltr"
                          rows={3}
                          value={headerSubtitleEn}
                          onChange={(e) => setHeaderSubtitleEn(e.target.value)}
                          placeholder={DEFAULT_SYSTEM_SETTINGS.print_header_subtitle_en ?? ""}
                          className="bg-white w-full min-w-0 resize-none leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Signature & Footer Section */}
              <div className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 sm:p-5 space-y-4 w-full min-w-0">
                <div className="space-y-1.5 w-full min-w-0">
                  <Label className="text-xs font-semibold text-slate-700">
                    {t("print_signature_name_label")}
                  </Label>
                  <Input
                    dir="auto"
                    value={signatureName}
                    onChange={(e) => setSignatureName(e.target.value)}
                    placeholder={DEFAULT_SYSTEM_SETTINGS.print_signature_name ?? ""}
                    className="bg-white w-full min-w-0"
                  />
                </div>
                <div className="space-y-1.5 w-full min-w-0">
                  <Label className="text-xs font-semibold text-slate-700">
                    {t("print_footer_text_label")}
                  </Label>
                  <Textarea
                    dir="auto"
                    rows={2}
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder={t("print_footer_placeholder")}
                    className="bg-white w-full min-w-0 resize-none leading-relaxed"
                  />
                </div>
              </div>
            </TabsContent>

            {/* Live Preview Tab */}
            <TabsContent
              value="preview"
              className="mt-0 min-w-0 w-full focus-visible:ring-0"
              data-testid="tab-preview-content"
            >
              <div className="rounded-2xl border border-border-subtle bg-slate-100/70 p-4 sm:p-5 overflow-x-auto">
                <div
                  className="mx-auto w-full min-w-[440px] max-w-[560px] rounded-xl border border-slate-200 bg-white p-6 text-black shadow-card space-y-6"
                  dir="rtl"
                >
                  {layoutStyle === "custom_image" && resolvedLetterhead ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolvedLetterhead}
                      alt={t("print_letterhead_image")}
                      className="w-full max-h-28 object-contain"
                    />
                  ) : (
                    <div
                      dir="rtl"
                      className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b-2 border-slate-900 pb-3 text-[11px]"
                    >
                      <div
                        dir="rtl"
                        className="text-right leading-relaxed whitespace-pre-line font-arabic"
                      >
                        <div className="font-bold text-xs">{headerTitleAr}</div>
                        <div>{headerSubtitleAr}</div>
                      </div>
                      <div className="flex items-center justify-center px-2">
                        {resolvedLogo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolvedLogo}
                            alt={t("print_logo_label")}
                            className="h-14 w-14 object-contain"
                          />
                        ) : (
                          <div className="grid h-12 w-12 place-items-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400">
                            {t("print_preview_logo_placeholder")}
                          </div>
                        )}
                      </div>
                      <div dir="ltr" className="text-left leading-relaxed whitespace-pre-line">
                        <div className="font-bold text-xs">{headerTitleEn}</div>
                        <div>{headerSubtitleEn}</div>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 py-10 text-center text-xs text-slate-400">
                    {t("print_preview_content_placeholder")}
                  </div>

                  <div className="border-t border-slate-200 pt-4 flex items-end justify-between gap-4 text-[11px]">
                    <div className="text-center">
                      <div className="font-semibold text-slate-700">
                        {t("print_signature_name_label")}
                      </div>
                      <div
                        dir="auto"
                        className="mt-4 border-t border-slate-400 pt-1 min-w-[140px]"
                      >
                        {signatureName || DEFAULT_SYSTEM_SETTINGS.print_signature_name}
                      </div>
                    </div>
                    {footerText && (
                      <div
                        dir="auto"
                        className="text-[10px] text-slate-500 max-w-[260px] leading-relaxed"
                      >
                        {footerText}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 border-t border-border-subtle bg-slate-50/60 px-5 py-3.5 sm:px-6 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <DialogFooter>
              <Button
                type="button"
                variant="pillSecondary"
                onClick={() => onOpenChange(false)}
                disabled={saving}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="pillPrimary"
                onClick={handleSave}
                disabled={saving}
                className="w-full sm:w-auto gap-1.5"
                data-testid="print-settings-save"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
