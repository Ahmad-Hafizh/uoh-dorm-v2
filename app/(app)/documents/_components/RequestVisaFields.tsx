"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker } from "@/components/ui/date-picker";
import { AlertCircle, Plane } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

export interface RequestVisaFieldsProps {
  requestType: string;
  studentResidencyExpiry: string;
  visaValidityType: "return_before" | "duration_days";
  returnToKsaBefore: string;
  durationDays: string | number;
  iqomahExpiryDate: string | null;
  daysRemainingInIqomah: number | null;
  visaValidityExceeded: boolean;
  onVisaValidityTypeChange: (val: "return_before" | "duration_days") => void;
  onReturnToKsaBeforeChange: (val: string) => void;
  onDurationDaysChange: (val: string) => void;
  idPrefix: string;
  testIdPrefix?: string;
}

export function RequestVisaFields({
  requestType,
  studentResidencyExpiry,
  visaValidityType,
  returnToKsaBefore,
  durationDays,
  iqomahExpiryDate,
  daysRemainingInIqomah,
  visaValidityExceeded,
  onVisaValidityTypeChange,
  onReturnToKsaBeforeChange,
  onDurationDaysChange,
  idPrefix,
  testIdPrefix = "",
}: RequestVisaFieldsProps) {
  const { t } = useI18n();
  if (requestType !== "exit_reentry_visa") return null;

  const todayISO = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-primary font-semibold text-xs border-b border-slate-200 pb-2">
        <Plane className="h-4 w-4" />
        <span>
          {t("exit_reentry_visa")} · {t("visa_validity")}
        </span>
      </div>

      {/* Iqomah Validity Notice */}
      <Alert variant="warning" className="rounded-2xl border-amber-300 bg-amber-50 text-amber-900">
        <AlertCircle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-xs leading-relaxed text-amber-800">
          {t("doc_visa_iqomah_notice").replace("{date}", studentResidencyExpiry)}
        </AlertDescription>
      </Alert>

      {/* Visa Validity Type Radio */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold">{t("visa_validity")}</Label>
        <RadioGroup
          value={visaValidityType}
          onValueChange={(v) => onVisaValidityTypeChange(v as "return_before" | "duration_days")}
          className="flex flex-col sm:flex-row gap-4 pt-1"
          data-testid="visa-validity-type-radio"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="return_before" id={`${idPrefix}-vv-return-before`} />
            <Label
              htmlFor={`${idPrefix}-vv-return-before`}
              className="cursor-pointer font-normal text-sm"
            >
              {t("return_to_ksa_before")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="duration_days" id={`${idPrefix}-vv-duration-days`} />
            <Label
              htmlFor={`${idPrefix}-vv-duration-days`}
              className="cursor-pointer font-normal text-sm"
            >
              {t("duration_in_days")}
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Option 1: Return to KSA before DatePicker */}
      {visaValidityType === "return_before" ? (
        <div className="space-y-1.5" data-testid="visa-return-before-wrapper">
          <Label className="text-xs font-medium">
            {t("return_to_ksa_before")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={returnToKsaBefore}
            onChange={onReturnToKsaBeforeChange}
            minDate={todayISO}
            maxDate={iqomahExpiryDate || undefined}
            placeholder={t("return_to_ksa_before")}
          />
          <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
            {t("return_to_ksa_before_desc")}
          </p>
        </div>
      ) : (
        /* Option 2: Duration in Days Input */
        <div className="space-y-1.5" data-testid="visa-duration-days-wrapper">
          <Label className="text-xs font-medium">
            {t("duration_in_days")} <span className="text-rose-500">*</span>
          </Label>
          <Input
            dir="ltr"
            type="number"
            min={1}
            max={daysRemainingInIqomah !== null ? daysRemainingInIqomah : 365}
            placeholder="e.g. 30, 60, 90..."
            value={durationDays}
            onChange={(e) => onDurationDaysChange(e.target.value)}
            className="text-start tabular-nums"
            data-testid="visa-duration-days-input"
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
          className="rounded-2xl border-rose-300 bg-rose-50 text-rose-900 mt-2"
          data-testid={`${testIdPrefix}visa-validity-exceeded-alert`}
        >
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <AlertTitle className="font-semibold text-rose-900 text-xs">
            {t("visa_validity_exceeded_title")}
          </AlertTitle>
          <AlertDescription className="text-xs leading-relaxed text-rose-800 mt-1">
            {t("doc_visa_exceeded_detail")
              .replace("{date}", studentResidencyExpiry)
              .replace("{days}", daysRemainingInIqomah !== null ? String(daysRemainingInIqomah) : "")}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
