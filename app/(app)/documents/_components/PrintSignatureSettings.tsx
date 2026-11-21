"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintSignatureSettings({ state }: { state: DocumentsPageState }) {
  const { t, printSignatureName, setPrintSignatureName, printFooterText, setPrintFooterText } =
    state;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
      <div>
        <h4 className="text-sm font-bold text-slate-800">{t("print_signature_section")}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">
          تخصيص أسماء ومسميات الاعتماد والتواقيع الرسمية أسفل التقرير المطبوع
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">
            {t("print_applicant_label")}
          </Label>
          <Input
            value="توقيع الطالب مقدم الطلب"
            disabled
            className="bg-slate-100/80 text-slate-500 text-xs cursor-not-allowed"
          />
          <span className="text-[10px] text-muted-foreground block">
            يعتمد تلقائياً اسم الطالب صاحب المعاملة
          </span>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">
            {t("print_signature_name_label")}
          </Label>
          <Input
            value={printSignatureName}
            onChange={(e) => setPrintSignatureName(e.target.value)}
            placeholder="د. فهد الشمري (مشرف الإسكان)"
            className="text-xs bg-white"
          />
          <span className="text-[10px] text-muted-foreground block">
            الاسم المطبوع أسفل خط التوقيع
          </span>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">{t("print_stamp_label")}</Label>
          <Input
            value="الختم الرسمي والتاريخ"
            disabled
            className="bg-slate-100/80 text-slate-500 text-xs cursor-not-allowed"
          />
          <span className="text-[10px] text-muted-foreground block">
            دائرة الختم الرسمي لإدارة الإسكان
          </span>
        </div>
      </div>

      {/* Optional Footer Text */}
      <div className="pt-3 border-t border-slate-200 space-y-1.5">
        <Label className="text-xs font-semibold text-slate-700">
          {t("print_footer_text_label")}
        </Label>
        <Textarea
          rows={2}
          placeholder="e.g. وثيقة رسمية صادرة من عمادة شؤون الطلاب - جامعة حائل..."
          value={printFooterText}
          onChange={(e) => setPrintFooterText(e.target.value)}
          className="text-xs bg-white"
        />
      </div>
    </div>
  );
}
