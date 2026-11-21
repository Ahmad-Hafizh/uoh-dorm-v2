"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker } from "@/components/ui/date-picker";
import { AlertCircle, Plane } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";

export function EditRequestVisaFields({
  state,
  studentResidencyExpiry,
  watchedVisaValidityType,
  watchedReturnToKsaBefore,
  iqomahExpiryDate,
  daysRemainingInIqomah,
  watchedDurationDays,
  visaValidityExceeded,
  doc,
}: {
  state: EditDocumentRequestState;
  studentResidencyExpiry: string;
  watchedVisaValidityType: "return_before" | "duration_days";
  watchedReturnToKsaBefore: string;
  iqomahExpiryDate: string | null;
  daysRemainingInIqomah: number | null;
  watchedDurationDays: string | number;
  visaValidityExceeded: boolean;
  doc: DocumentRequestItem;
}) {
  const { t, lang, setValue } = state;
  return (
    <>
      {doc.request_type === "exit_reentry_visa" && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
            <Plane className="h-4 w-4" />
            <span>
              {t("exit_reentry_visa")} · {t("visa_validity")}
            </span>
          </div>

          <Alert variant="warning" className="border-amber-300 bg-amber-50 text-amber-900">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-xs leading-relaxed text-amber-800">
              {lang === "ar"
                ? `يرجى ملاحظة أن مدة التأشيرة لا يمكن أن تتجاوز صلاحية هوية مقيم (الإقامة). تاريخ انتهاء هوية الإقامة هو (${studentResidencyExpiry}).`
                : `Please note that the visa duration cannot exceed the Resident ID Validity. The resident ID will Expire on (${studentResidencyExpiry}).`}
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">{t("visa_validity")}</Label>
            <RadioGroup
              value={watchedVisaValidityType}
              onValueChange={(v) =>
                setValue("visa_validity_type", v as "return_before" | "duration_days")
              }
              className="flex flex-col sm:flex-row gap-4 pt-1"
            >
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="return_before" id="edit-vv-return-before" />
                <Label
                  htmlFor="edit-vv-return-before"
                  className="cursor-pointer font-normal text-sm"
                >
                  {t("return_to_ksa_before")}
                </Label>
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <RadioGroupItem value="duration_days" id="edit-vv-duration-days" />
                <Label
                  htmlFor="edit-vv-duration-days"
                  className="cursor-pointer font-normal text-sm"
                >
                  {t("duration_in_days")}
                </Label>
              </div>
            </RadioGroup>
          </div>

          {watchedVisaValidityType === "return_before" ? (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {t("return_to_ksa_before")} <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={watchedReturnToKsaBefore}
                onChange={(d) => setValue("return_to_ksa_before", d, { shouldValidate: true })}
                minDate={new Date().toISOString().split("T")[0]}
                maxDate={iqomahExpiryDate || undefined}
                placeholder={t("return_to_ksa_before")}
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                {t("return_to_ksa_before_desc")}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {t("duration_in_days")} <span className="text-red-500">*</span>
              </Label>
              <Input
                type="number"
                min={1}
                max={daysRemainingInIqomah !== null ? daysRemainingInIqomah : 365}
                placeholder="e.g. 30, 60, 90..."
                value={watchedDurationDays}
                onChange={(e) => setValue("duration_days", e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                {t("duration_in_days_desc")}
              </p>
            </div>
          )}

          {/* Alert when visa validity exceeds Iqomah validity */}
          {visaValidityExceeded && (
            <Alert
              variant="destructive"
              className="border-red-300 bg-red-50 text-red-900 mt-2"
              data-testid="edit-visa-validity-exceeded-alert"
            >
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertTitle className="font-semibold text-red-900 text-xs">
                {t("visa_validity_exceeded_title")}
              </AlertTitle>
              <AlertDescription className="text-xs leading-relaxed text-red-800 mt-1">
                {lang === "ar"
                  ? `مدة أو تاريخ صلاحية التأشيرة المطلوبة تتجاوز تاريخ انتهاء صلاحية الإقامة (${studentResidencyExpiry}). يرجى اختيار تاريخ قبل انتهاء الإقامة أو مدة لا تتجاوز ${daysRemainingInIqomah !== null ? daysRemainingInIqomah : ""} يوماً.`
                  : `The requested visa validity exceeds your Iqomah expiration date (${studentResidencyExpiry}). Please select a date prior to Iqomah expiry or a duration not exceeding ${daysRemainingInIqomah !== null ? daysRemainingInIqomah : ""} days.`}
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </>
  );
}
