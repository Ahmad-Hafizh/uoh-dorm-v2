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
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";

export function EditRequestLetterFields({
  state,
  watchedAddressedTo,
  watchedAddressedToOther,
  watchedLetterLanguage,
  watchedDeliveryMethod,
  doc,
}: {
  state: EditDocumentRequestState;
  watchedAddressedTo: string;
  watchedAddressedToOther: string;
  watchedLetterLanguage: "ar" | "en";
  watchedDeliveryMethod: "softcopy" | "hardcopy";
  doc: DocumentRequestItem;
}) {
  const { t, setValue } = state;
  return (
    <>
      {doc.request_type === "letter_of_enrollment" && (
        <div
          className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
          data-testid="edit-letter-of-enrollment-section"
        >
          <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
            <FileText className="h-4 w-4" />
            <span>{t("letter_of_enrollment")}</span>
          </div>

          {/* 1. Addressed To (جهة التوجيه) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              {t("addressed_to")} <span className="text-red-500">*</span>
            </Label>
            <Select
              value={watchedAddressedTo}
              onValueChange={(val) => setValue("addressed_to", val, { shouldValidate: true })}
            >
              <SelectTrigger data-testid="edit-addressed-to-select">
                <SelectValue placeholder={t("addressed_to")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Bank">{t("bank")}</SelectItem>
                <SelectItem value="Jawazat (Immigration)">{t("jawazat")}</SelectItem>
                <SelectItem value="Embassy">{t("embassy")}</SelectItem>
                <SelectItem value="Other">{t("other")}</SelectItem>
              </SelectContent>
            </Select>

            {/* Conditional Text Input if "Other" is chosen */}
            {watchedAddressedTo === "Other" && (
              <div className="pt-2 space-y-1.5" data-testid="edit-addressed-to-other-wrapper">
                <Label className="text-xs font-medium">
                  {t("specify_institution")} <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder={t("specify_institution")}
                  value={watchedAddressedToOther}
                  onChange={(e) =>
                    setValue("addressed_to_other", e.target.value, {
                      shouldValidate: true,
                    })
                  }
                  data-testid="edit-addressed-to-other-input"
                />
              </div>
            )}
          </div>

          {/* 2. Letter Language (لغة الخطاب) */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">
              {t("letter_language")} <span className="text-red-500">*</span>
            </Label>
            <RadioGroup
              value={watchedLetterLanguage}
              onValueChange={(val) =>
                setValue("letter_language", val as "ar" | "en", {
                  shouldValidate: true,
                })
              }
              className="flex flex-col sm:flex-row gap-4 pt-1"
              data-testid="edit-letter-language-radio"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="ar" id="edit-lang-ar-modal" />
                <Label htmlFor="edit-lang-ar-modal" className="cursor-pointer font-normal text-sm">
                  {t("arabic_lang")}
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="en" id="edit-lang-en-modal" />
                <Label htmlFor="edit-lang-en-modal" className="cursor-pointer font-normal text-sm">
                  {t("english_lang")}
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* 3. Delivery Method (طريقة الاستلام) */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">
              {t("delivery_method")} <span className="text-red-500">*</span>
            </Label>
            <RadioGroup
              value={watchedDeliveryMethod}
              onValueChange={(val) =>
                setValue("delivery_method", val as "softcopy" | "hardcopy", {
                  shouldValidate: true,
                })
              }
              className="flex flex-col sm:flex-row gap-4 pt-1"
              data-testid="edit-delivery-method-radio"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="softcopy" id="edit-dm-softcopy-modal" />
                <Label
                  htmlFor="edit-dm-softcopy-modal"
                  className="cursor-pointer font-normal text-sm"
                >
                  {t("softcopy")}
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="hardcopy" id="edit-dm-hardcopy-modal" />
                <Label
                  htmlFor="edit-dm-hardcopy-modal"
                  className="cursor-pointer font-normal text-sm"
                >
                  {t("hardcopy")}
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>
      )}
    </>
  );
}
