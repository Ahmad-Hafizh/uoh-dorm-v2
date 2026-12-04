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
 * Used inline from `/students` (and shareable across print-enabled modules).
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
  const { t, lang } = useI18n();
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        data-testid="inline-print-settings-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Settings className="h-5 w-5 text-primary" />
            <span>{t("print_settings")}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("print_settings_desc")}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "editor" | "preview")}
          className="flex-1 overflow-hidden flex flex-col min-h-0"
        >
          <TabsList className="grid grid-cols-2 mb-4 shrink-0">
            <TabsTrigger value="editor" className="gap-2">
              <Sliders className="h-4 w-4" />
              <span>{t("tab_editor")}</span>
            </TabsTrigger>
            <TabsTrigger value="preview" className="gap-2">
              <Eye className="h-4 w-4" />
              <span>{t("tab_preview")}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="editor" className="flex-1 overflow-y-auto pe-1 space-y-5 mt-0">
            {/* Layout Style */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700">
                {t("print_header_type")}
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setLayoutStyle("standard")}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-start transition-all ${
                    layoutStyle === "standard"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <Type className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t("print_style_standard")}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t("print_style_standard_desc")}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutStyle("custom_image")}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-start transition-all ${
                    layoutStyle === "custom_image"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <ImageIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {t("print_style_custom_image")}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t("print_style_custom_image_desc")}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {layoutStyle === "custom_image" ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <Label className="text-xs font-semibold text-slate-700">
                  {t("print_letterhead_image")}
                </Label>
                <FileUpload
                  kind="letterhead"
                  value={letterheadUrl}
                  onChange={(fid) => setLetterheadUrl(fid)}
                />
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700">
                    {t("print_logo_label")}
                  </Label>
                  <FileUpload
                    kind="logo"
                    value={logoUrl}
                    onChange={(fid) => setLogoUrl(fid)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-slate-700">
                      {t("print_header_title_ar_label")}
                    </Label>
                    <Input
                      dir="rtl"
                      value={headerTitleAr}
                      onChange={(e) => setHeaderTitleAr(e.target.value)}
                      className="text-xs bg-white"
                    />
                    <Textarea
                      dir="rtl"
                      rows={3}
                      value={headerSubtitleAr}
                      onChange={(e) => setHeaderSubtitleAr(e.target.value)}
                      className="text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-slate-700">
                      {t("print_header_title_en_label")}
                    </Label>
                    <Input
                      dir="ltr"
                      value={headerTitleEn}
                      onChange={(e) => setHeaderTitleEn(e.target.value)}
                      className="text-xs bg-white"
                    />
                    <Textarea
                      dir="ltr"
                      rows={3}
                      value={headerSubtitleEn}
                      onChange={(e) => setHeaderSubtitleEn(e.target.value)}
                      className="text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Signature & Footer */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                  {t("print_signature_name_label")}
                </Label>
                <Input
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  placeholder="مشرف الإسكان الطلابي"
                  className="text-xs bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                  {t("print_footer_text_label")}
                </Label>
                <Textarea
                  rows={2}
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="text-xs bg-white"
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="preview" className="flex-1 overflow-y-auto pe-1 mt-0">
            <div className="rounded-lg bg-slate-200/70 p-4 flex flex-col items-center">
              <div
                className="w-full max-w-[560px] rounded border border-slate-300 bg-white p-6 text-black shadow-lg space-y-6"
                dir="rtl"
              >
                {layoutStyle === "custom_image" && resolvedLetterhead ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolvedLetterhead}
                    alt="Letterhead"
                    className="w-full max-h-28 object-contain"
                  />
                ) : (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b-2 border-slate-900 pb-3 text-[11px]">
                    <div className="text-right leading-relaxed whitespace-pre-line">
                      <div className="font-bold text-xs">{headerTitleAr}</div>
                      <div>{headerSubtitleAr}</div>
                    </div>
                    <div className="flex items-center justify-center px-2">
                      {resolvedLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolvedLogo}
                          alt="Logo"
                          className="h-14 w-14 object-contain"
                        />
                      ) : (
                        <div className="grid h-12 w-12 place-items-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400">
                          LOGO
                        </div>
                      )}
                    </div>
                    <div className="text-left leading-relaxed whitespace-pre-line" dir="ltr">
                      <div className="font-bold text-xs">{headerTitleEn}</div>
                      <div>{headerSubtitleEn}</div>
                    </div>
                  </div>
                )}

                <div className="rounded border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  {lang === "ar" ? "معاينة محتوى الجدول / الوثيقة" : "Document / Table Content Preview"}
                </div>

                <div className="border-t border-slate-200 pt-4 flex items-end justify-between text-[11px]">
                  <div className="text-center">
                    <div className="font-semibold text-slate-700">{t("print_signature_name_label")}</div>
                    <div className="mt-4 border-t border-slate-400 pt-1 min-w-[140px]">
                      {signatureName || "مشرف الإسكان الطلابي"}
                    </div>
                  </div>
                  {footerText && (
                    <div className="text-[10px] text-slate-500 max-w-[260px] text-left">
                      {footerText}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving} className="gap-1.5">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t("save")}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
