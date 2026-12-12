"use client";

import { useState } from "react";
import { FileCheck2, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useI18n } from "@/context/I18nContext";
import type { DocumentRequest } from "../_lib/types";
import type { StipendQmsVariant } from "./PrintableStipendQmsForms";

export interface StipendQmsPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: DocumentRequest | null;
  onConfirmPrint: (variant: StipendQmsVariant, includeHeaderFooter: boolean) => void;
}

function getDefaultVariant(request: DocumentRequest | null): StipendQmsVariant {
  const reason = request?.dynamic_data?.stipend_reason;
  if (reason === "BACKPAY_MULTI_MONTH") return "FORM_15_40";
  return "FORM_15_30";
}

function StipendQmsPrintDialogBody({
  request,
  onOpenChange,
  onConfirmPrint,
}: {
  request: DocumentRequest;
  onOpenChange: (open: boolean) => void;
  onConfirmPrint: (variant: StipendQmsVariant, includeHeaderFooter: boolean) => void;
}) {
  const { t } = useI18n();
  const [variant, setVariant] = useState<StipendQmsVariant>(() => getDefaultVariant(request));
  const [headerMode, setHeaderMode] = useState<"with" | "without">("with");

  const includeHeaderFooter = headerMode === "with";

  const selectedFormLabel =
    variant === "FORM_15_40"
      ? t("qms_form_15_40_title")
      : variant === "FORM_15_30"
        ? t("qms_form_15_30_title")
        : t("qms_form_both_title");

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 type-section-title font-bold text-slate-900">
          <FileText className="h-4 w-4 text-primary shrink-0" />
          <span>{t("qms_print_dialog_title")}</span>
        </DialogTitle>
        <DialogDescription className="type-meta text-slate-500">
          {t("qms_print_dialog_desc")}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 py-1">
        {/* Form Selection (3 Radio Options) */}
        <div className="space-y-2">
          <Label className="type-label font-semibold text-slate-700">
            {t("qms_select_form_label")}
          </Label>
          <RadioGroup
            value={variant}
            onValueChange={(v) => setVariant(v as StipendQmsVariant)}
            className="flex flex-col gap-2"
            data-testid="qms-variant-radio"
          >
            <label
              htmlFor="qms-var-15-40"
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                variant === "FORM_15_40"
                  ? "border-primary bg-blue-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <RadioGroupItem value="FORM_15_40" id="qms-var-15-40" className="mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="type-body font-semibold text-slate-900">
                    {t("qms_form_15_40_title")}
                  </span>
                  <span
                    dir="ltr"
                    className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 type-badge font-mono font-semibold text-slate-700"
                  >
                    HU-QMS-F-15/40
                  </span>
                </div>
                <p className="type-meta text-slate-500">{t("qms_form_15_40_desc")}</p>
              </div>
            </label>

            <label
              htmlFor="qms-var-15-30"
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                variant === "FORM_15_30"
                  ? "border-primary bg-blue-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <RadioGroupItem value="FORM_15_30" id="qms-var-15-30" className="mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="type-body font-semibold text-slate-900">
                    {t("qms_form_15_30_title")}
                  </span>
                  <span
                    dir="ltr"
                    className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 type-badge font-mono font-semibold text-slate-700"
                  >
                    HU-QMS-F-15/30
                  </span>
                </div>
                <p className="type-meta text-slate-500">{t("qms_form_15_30_desc")}</p>
              </div>
            </label>

            <label
              htmlFor="qms-var-both"
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                variant === "BOTH"
                  ? "border-primary bg-blue-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <RadioGroupItem value="BOTH" id="qms-var-both" className="mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="type-body font-semibold text-slate-900">
                    {t("qms_form_both_title")}
                  </span>
                  <span
                    dir="ltr"
                    className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 type-badge font-mono font-semibold text-slate-700"
                  >
                    15/40 + 15/30
                  </span>
                </div>
                <p className="type-meta text-slate-500">{t("qms_form_both_desc")}</p>
              </div>
            </label>
          </RadioGroup>
        </div>

        {/* Header & Footer Toggle (2 Clear Options) */}
        <div className="space-y-2">
          <Label className="type-label font-semibold text-slate-700">
            {t("qms_header_footer_label")}
          </Label>
          <RadioGroup
            value={headerMode}
            onValueChange={(v) => setHeaderMode(v as "with" | "without")}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            data-testid="qms-header-footer-radio"
          >
            <label
              htmlFor="qms-hf-with"
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                headerMode === "with"
                  ? "border-primary bg-blue-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <RadioGroupItem value="with" id="qms-hf-with" className="mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="type-body font-semibold text-slate-900">
                  {t("qms_with_header_footer")}
                </div>
                <p className="type-meta text-slate-500">{t("qms_with_header_footer_desc")}</p>
              </div>
            </label>

            <label
              htmlFor="qms-hf-without"
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                headerMode === "without"
                  ? "border-primary bg-blue-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <RadioGroupItem value="without" id="qms-hf-without" className="mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="type-body font-semibold text-slate-900">
                  {t("qms_without_header_footer")}
                </div>
                <p className="type-meta text-slate-500">{t("qms_without_header_footer_desc")}</p>
              </div>
            </label>
          </RadioGroup>
        </div>

        {/* Active Print Options Summary */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 flex items-start gap-2.5">
          <FileCheck2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5 type-meta text-slate-700">
            <div className="font-semibold text-slate-900">{selectedFormLabel}</div>
            <div>
              {includeHeaderFooter
                ? t("qms_summary_with_hf")
                : t("qms_summary_without_hf")}
            </div>
          </div>
        </div>
      </div>

      <DialogFooter className="pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          className="w-full sm:w-auto"
        >
          {t("cancel")}
        </Button>
        <Button
          type="button"
          variant="pillPrimary"
          onClick={() => onConfirmPrint(variant, includeHeaderFooter)}
          className="w-full sm:w-auto gap-1.5"
          data-testid="qms-confirm-print-btn"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>{t("qms_print_or_save_pdf")}</span>
        </Button>
      </DialogFooter>
    </>
  );
}

export function StipendQmsPrintDialog({
  open,
  onOpenChange,
  request,
  onConfirmPrint,
}: StipendQmsPrintDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" data-testid="stipend-qms-print-dialog">
        {request && (
          <StipendQmsPrintDialogBody
            key={request.id}
            request={request}
            onOpenChange={onOpenChange}
            onConfirmPrint={onConfirmPrint}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
