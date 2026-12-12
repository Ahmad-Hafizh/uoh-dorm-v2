"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DatePicker } from "@/components/ui/date-picker";
import { AlertCircle, Plane } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";

export interface RequestVisaFieldsProps {
  requestType: string;
  studentResidencyExpiry: string;
  exitDate?: string;
  returnDate?: string;
  visaValidityType: "return_before" | "duration_days";
  returnToKsaBefore: string;
  durationDays: string | number;
  iqomahExpiryDate: string | null;
  daysRemainingInIqomah: number | null;
  visaValidityExceeded: boolean;
  onExitDateChange?: (val: string) => void;
  onReturnDateChange?: (val: string) => void;
  onVisaValidityTypeChange: (val: "return_before" | "duration_days") => void;
  onReturnToKsaBeforeChange: (val: string) => void;
  onDurationDaysChange: (val: string) => void;
  idPrefix: string;
  testIdPrefix?: string;
}

export function RequestVisaFields({
  requestType,
  studentResidencyExpiry,
  exitDate = "",
  returnDate = "",
  visaValidityType,
  returnToKsaBefore,
  durationDays,
  iqomahExpiryDate,
  daysRemainingInIqomah,
  visaValidityExceeded,
  onExitDateChange,
  onReturnDateChange,
  onVisaValidityTypeChange,
  onReturnToKsaBeforeChange,
  onDurationDaysChange,
  idPrefix,
  testIdPrefix = "",
}: RequestVisaFieldsProps) {
  const { t } = useI18n();
  if (toCatalogServiceCode(requestType) !== "EXIT_REENTRY_VISA") return null;

  const todayISO = new Date().toISOString().split("T")[0];
  const maxDurationDays =
    daysRemainingInIqomah !== null ? Math.min(90, daysRemainingInIqomah) : 90;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
        <Plane className="h-4 w-4" />
        <span>
          {t("exit_reentry_visa")} · {t("visa_validity")}
        </span>
      </div>

      {/* Iqomah Validity Notice */}
      <Alert
        variant="warning"
        size="slim"
        className="border-amber-300 bg-amber-50 text-amber-900"
      >
        <AlertCircle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="type-meta leading-relaxed text-amber-800">
          {t("doc_visa_iqomah_notice").replace("{date}", studentResidencyExpiry)}
        </AlertDescription>
      </Alert>

      {/* Planned Exit & Return Dates (prefilled when coming from Return Ticket CTA) */}
      {(onExitDateChange || onReturnDateChange) && (
        <div className="space-y-2">
          <Label className="type-label font-semibold text-slate-700">
            {t("doc_visa_travel_dates_optional")}
          </Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="type-meta text-slate-600">{t("doc_exit_date")}</Label>
              <DatePicker
                value={exitDate}
                onChange={(d) => onExitDateChange?.(d)}
                minDate={todayISO}
                maxDate={iqomahExpiryDate || undefined}
                placeholder={t("doc_exit_date")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="type-meta text-slate-600">{t("doc_return_date_planned")}</Label>
              <DatePicker
                value={returnDate}
                onChange={(d) => onReturnDateChange?.(d)}
                minDate={exitDate || todayISO}
                maxDate={iqomahExpiryDate || undefined}
                placeholder={t("doc_return_date_planned")}
              />
            </div>
          </div>
        </div>
      )}

      {/* Visa Validity Type Radio */}
      <div className="space-y-2">
        <Label className="type-label font-semibold">{t("visa_validity")}</Label>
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
          <Label className="type-label font-medium">
            {t("return_to_ksa_before")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={returnToKsaBefore}
            onChange={onReturnToKsaBeforeChange}
            minDate={todayISO}
            maxDate={iqomahExpiryDate || undefined}
            placeholder={t("return_to_ksa_before")}
          />
          <p className="type-meta text-slate-500 leading-relaxed pt-1">
            {t("return_to_ksa_before_desc")}
          </p>
        </div>
      ) : (
        /* Option 2: Duration in Days Input (1-90) */
        <div className="space-y-1.5" data-testid="visa-duration-days-wrapper">
          <Label className="type-label font-medium">
            {t("duration_in_days")} <span className="text-rose-500">*</span>
          </Label>
          <Input
            dir="ltr"
            type="number"
            min={1}
            max={maxDurationDays > 0 ? maxDurationDays : 90}
            placeholder="e.g. 30, 60, 90"
            value={durationDays}
            onChange={(e) => onDurationDaysChange(e.target.value)}
            className="text-start tabular-nums"
            data-testid="visa-duration-days-input"
          />
          <p className="type-meta text-slate-500 leading-relaxed pt-1">
            {t("duration_in_days_desc")}
          </p>
        </div>
      )}

      {/* Alert when visa validity exceeds Iqomah validity */}
      {visaValidityExceeded && (
        <Alert
          variant="destructive"
          size="slim"
          className="border-rose-300 bg-rose-50 text-rose-900 mt-2"
          data-testid={`${testIdPrefix}visa-validity-exceeded-alert`}
        >
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <div>
            <AlertTitle className="font-semibold text-rose-900">
              {t("visa_validity_exceeded_title")}
            </AlertTitle>
            <AlertDescription className="type-meta leading-relaxed text-rose-800 mt-1">
              {t("doc_visa_exceeded_detail")
                .replace("{date}", studentResidencyExpiry)
                .replace("{days}", daysRemainingInIqomah !== null ? String(daysRemainingInIqomah) : "")}
            </AlertDescription>
          </div>
        </Alert>
      )}
    </div>
  );
}
