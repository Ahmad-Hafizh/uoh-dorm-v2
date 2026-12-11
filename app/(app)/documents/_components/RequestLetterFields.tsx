"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FileText } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";

export interface RequestLetterFieldsProps {
  requestType: string;
  addressedTo: string;
  addressedToOther: string;
  letterLanguage: "ar" | "en" | "both";
  deliveryMethod: "softcopy" | "hardcopy";
  purpose?: string;
  onAddressedToChange: (val: string) => void;
  onAddressedToOtherChange: (val: string) => void;
  onLetterLanguageChange: (val: "ar" | "en" | "both") => void;
  onDeliveryMethodChange: (val: "softcopy" | "hardcopy") => void;
  onPurposeChange?: (val: string) => void;
  idPrefix: string;
  testIdPrefix?: string;
}

export function RequestLetterFields({
  requestType,
  addressedTo,
  addressedToOther,
  letterLanguage,
  deliveryMethod,
  purpose = "",
  onAddressedToChange,
  onAddressedToOtherChange,
  onLetterLanguageChange,
  onDeliveryMethodChange,
  onPurposeChange,
  idPrefix,
  testIdPrefix = "",
}: RequestLetterFieldsProps) {
  const { t } = useI18n();
  if (toCatalogServiceCode(requestType) !== "LETTER_OF_ENROLLMENT") return null;

  return (
    <div
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid={`${testIdPrefix}letter-of-enrollment-section`}
    >
      <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
        <FileText className="h-4 w-4" />
        <span>{t("letter_of_enrollment")}</span>
      </div>

      {/* 1. Addressed To */}
      <div className="space-y-1.5">
        <Label className="type-label font-semibold">
          {t("addressed_to")} <span className="text-rose-500">*</span>
        </Label>
        <Select value={addressedTo} onValueChange={onAddressedToChange}>
          <SelectTrigger data-testid={`${testIdPrefix}addressed-to-select`}>
            <SelectValue placeholder={t("addressed_to")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Bank">{t("bank")}</SelectItem>
            <SelectItem value="Jawazat (Immigration)">{t("jawazat")}</SelectItem>
            <SelectItem value="Embassy">{t("embassy")}</SelectItem>
            <SelectItem value="Other">{t("other")}</SelectItem>
          </SelectContent>
        </Select>

        {addressedTo === "Other" && (
          <div className="pt-2 space-y-1.5" data-testid={`${testIdPrefix}addressed-to-other-wrapper`}>
            <Label className="type-label font-medium">
              {t("specify_institution")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              placeholder={t("specify_institution")}
              value={addressedToOther}
              onChange={(e) => onAddressedToOtherChange(e.target.value)}
              data-testid={`${testIdPrefix}addressed-to-other-input`}
            />
          </div>
        )}
      </div>

      {/* 2. Letter Language */}
      <div className="space-y-2">
        <Label className="type-label font-semibold">
          {t("letter_language")} <span className="text-rose-500">*</span>
        </Label>
        <RadioGroup
          value={letterLanguage}
          onValueChange={(val) => onLetterLanguageChange(val as "ar" | "en" | "both")}
          className="flex flex-col sm:flex-row flex-wrap gap-4 pt-1"
          data-testid={`${testIdPrefix}letter-language-radio`}
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="ar" id={`${idPrefix}-lang-ar`} />
            <Label htmlFor={`${idPrefix}-lang-ar`} className="cursor-pointer font-normal text-sm">
              {t("arabic_lang")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="en" id={`${idPrefix}-lang-en`} />
            <Label htmlFor={`${idPrefix}-lang-en`} className="cursor-pointer font-normal text-sm">
              {t("english_lang")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="both" id={`${idPrefix}-lang-both`} />
            <Label htmlFor={`${idPrefix}-lang-both`} className="cursor-pointer font-normal text-sm">
              {t("doc_letter_both_langs")}
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* 3. Delivery Method */}
      <div className="space-y-2">
        <Label className="type-label font-semibold">
          {t("delivery_method")} <span className="text-rose-500">*</span>
        </Label>
        <RadioGroup
          value={deliveryMethod}
          onValueChange={(val) => onDeliveryMethodChange(val as "softcopy" | "hardcopy")}
          className="flex flex-col sm:flex-row gap-4 pt-1"
          data-testid={`${testIdPrefix}delivery-method-radio`}
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="softcopy" id={`${idPrefix}-dm-softcopy`} />
            <Label
              htmlFor={`${idPrefix}-dm-softcopy`}
              className="cursor-pointer font-normal text-sm"
            >
              {t("softcopy")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="hardcopy" id={`${idPrefix}-dm-hardcopy`} />
            <Label
              htmlFor={`${idPrefix}-dm-hardcopy`}
              className="cursor-pointer font-normal text-sm"
            >
              {t("hardcopy")}
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* 4. Optional Purpose */}
      {onPurposeChange && (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-letter-purpose`}>{t("doc_letter_purpose")}</Label>
          <Input
            id={`${idPrefix}-letter-purpose`}
            value={purpose}
            onChange={(e) => onPurposeChange(e.target.value)}
            placeholder={t("doc_letter_purpose_placeholder")}
            data-testid={`${testIdPrefix}letter-purpose-input`}
          />
        </div>
      )}
    </div>
  );
}
