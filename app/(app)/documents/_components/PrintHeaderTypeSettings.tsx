"use client";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintHeaderTypeSettings({ state }: { state: DocumentsPageState }) {
  const { t, printLayoutStyle, setPrintLayoutStyle } = state;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div>
        <Label className="text-sm font-bold text-slate-800">{t("print_header_type")}</Label>
        <p className="text-xs text-muted-foreground mt-0.5">
          اختر ما إذا كنت ترغب في استخدام ترويسة نظامية ديناميكية أو رفع صورة بنر كاملة
        </p>
      </div>

      <RadioGroup
        value={printLayoutStyle}
        onValueChange={(val) => setPrintLayoutStyle(val as "standard" | "custom_image")}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <div
          onClick={() => setPrintLayoutStyle("standard")}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors bg-white",
            printLayoutStyle === "standard"
              ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
              : "border-slate-200 hover:border-slate-300",
          )}
        >
          <RadioGroupItem value="standard" id="opt_standard" className="mt-1 shrink-0" />
          <label htmlFor="opt_standard" className="cursor-pointer space-y-1 block">
            <span className="font-semibold text-sm text-slate-900 block">
              {t("print_style_standard")}
            </span>
            <span className="text-xs text-muted-foreground block leading-relaxed">
              {t("print_style_standard_desc")}
            </span>
          </label>
        </div>

        <div
          onClick={() => setPrintLayoutStyle("custom_image")}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors bg-white",
            printLayoutStyle === "custom_image"
              ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
              : "border-slate-200 hover:border-slate-300",
          )}
        >
          <RadioGroupItem value="custom_image" id="opt_custom_image" className="mt-1 shrink-0" />
          <label htmlFor="opt_custom_image" className="cursor-pointer space-y-1 block">
            <span className="font-semibold text-sm text-slate-900 block">
              {t("print_style_custom_image")}
            </span>
            <span className="text-xs text-muted-foreground block leading-relaxed">
              {t("print_style_custom_image_desc")}
            </span>
          </label>
        </div>
      </RadioGroup>
    </div>
  );
}
