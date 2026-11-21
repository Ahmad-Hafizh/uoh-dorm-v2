"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building } from "lucide-react";
import FileUpload, { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintLetterheadSettings({ state }: { state: DocumentsPageState }) {
  const {
    printLayoutStyle,
    t,
    printLetterheadUrl,
    setPrintLetterheadUrl,
    printLogoUrl,
    setPrintLogoUrl,
    printHeaderTitleAr,
    setPrintHeaderTitleAr,
    printHeaderSubtitleAr,
    setPrintHeaderSubtitleAr,
    printHeaderTitleEn,
    setPrintHeaderTitleEn,
    printHeaderSubtitleEn,
    setPrintHeaderSubtitleEn,
  } = state;
  return (
    <>
      {printLayoutStyle === "custom_image" ? (
        /* Option 2: Custom Banner Image */
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <Label className="flex items-center gap-1.5 font-bold text-sm text-slate-800">
            <Building className="h-4 w-4 text-primary" />
            <span>{t("print_letterhead_image")}</span>
          </Label>
          <p className="text-xs text-muted-foreground">
            قم برفع صورة كليشة كاملة تتضمن شعار الجامعة والترويسة (PNG أو JPG عالي الدقة).
          </p>
          <FileUpload
            kind="letterhead"
            value={printLetterheadUrl}
            onChange={setPrintLetterheadUrl}
            label={t("print_letterhead_image")}
            accept="image/*"
          />
          {printLetterheadUrl && (
            <div className="rounded border border-slate-200 p-2 bg-slate-50 mt-2">
              <span className="text-[10px] text-muted-foreground block mb-1">
                معاينة الصورة المرفوعة:
              </span>
              <img
                src={fileDownloadUrl(printLetterheadUrl)}
                alt="Letterhead Preview"
                className="max-h-24 max-w-full object-contain mx-auto"
              />
            </div>
          )}
        </div>
      ) : (
        /* Option 1: Standard Dynamic Text & Logo */
        <div className="space-y-4">
          {/* Center Logo Upload */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-1.5 font-bold text-sm text-slate-800">
                <Building className="h-4 w-4 text-primary" />
                <span>{t("print_logo_label")}</span>
              </Label>
              <span className="text-[11px] text-muted-foreground">{t("print_logo_hint")}</span>
            </div>
            <FileUpload
              kind="logo"
              value={printLogoUrl}
              onChange={setPrintLogoUrl}
              label={t("print_logo_label")}
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
            />
            {printLogoUrl && (
              <div className="flex items-center gap-3 rounded border border-slate-200 p-2 bg-slate-50 mt-2">
                <img
                  src={fileDownloadUrl(printLogoUrl)}
                  alt="Logo Preview"
                  className="w-12 h-12 object-contain rounded border bg-white p-1"
                />
                <div className="text-xs text-slate-600">
                  <span className="font-semibold block text-slate-800">تم اختيار الشعار</span>
                  <span>سيظهر في وسط ترويسة الصفحة الرسمية</span>
                </div>
              </div>
            )}
          </div>

          {/* Two Columns: Arabic & English Headers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Arabic Right Header */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3" dir="rtl">
              <div className="border-b border-slate-100 pb-2">
                <Label className="font-bold text-sm text-slate-800 block text-right font-arabic">
                  {t("print_header_arabic")}
                </Label>
                <span className="text-[11px] text-muted-foreground block text-right">
                  تظهر في الجانب الأيمن من الترويسة
                </span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 block text-right">
                  {t("print_header_title_ar_label")}
                </Label>
                <Input
                  value={printHeaderTitleAr}
                  onChange={(e) => setPrintHeaderTitleAr(e.target.value)}
                  placeholder="المملكة العربية السعودية"
                  className="font-arabic text-sm text-right"
                  dir="rtl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 block text-right">
                  {t("print_header_subtitle_ar_label")}
                </Label>
                <Textarea
                  rows={3}
                  value={printHeaderSubtitleAr}
                  onChange={(e) => setPrintHeaderSubtitleAr(e.target.value)}
                  placeholder={
                    "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي"
                  }
                  className="font-arabic text-xs text-right leading-relaxed"
                  dir="rtl"
                />
                <span className="text-[10px] text-muted-foreground block text-right">
                  {t("print_header_subtitle_hint")}
                </span>
              </div>
            </div>

            {/* English Left Header */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3" dir="ltr">
              <div className="border-b border-slate-100 pb-2">
                <Label className="font-bold text-sm text-slate-800 block text-left">
                  {t("print_header_english")}
                </Label>
                <span className="text-[11px] text-muted-foreground block text-left">
                  Appears on the left side of the letterhead
                </span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 block text-left">
                  {t("print_header_title_en_label")}
                </Label>
                <Input
                  value={printHeaderTitleEn}
                  onChange={(e) => setPrintHeaderTitleEn(e.target.value)}
                  placeholder="Kingdom of Saudi Arabia"
                  className="text-sm text-left"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 block text-left">
                  {t("print_header_subtitle_en_label")}
                </Label>
                <Textarea
                  rows={3}
                  value={printHeaderSubtitleEn}
                  onChange={(e) => setPrintHeaderSubtitleEn(e.target.value)}
                  placeholder={
                    "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin"
                  }
                  className="text-xs text-left leading-relaxed"
                  dir="ltr"
                />
                <span className="text-[10px] text-muted-foreground block text-left">
                  {t("print_header_subtitle_hint")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
