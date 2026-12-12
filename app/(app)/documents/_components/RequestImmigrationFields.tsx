"use client";

import { FileCheck2, Paperclip, ShieldAlert, ShieldCheck } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import { FINAL_EXIT_PLEDGE_TEXT_AR, toCatalogServiceCode } from "@/lib/documents/service-registry";
import { RequestVisaFields } from "./RequestVisaFields";

export interface RequestImmigrationFieldsProps {
  requestType: string;
  currentExpiryDate: string;
  studentResidencyExpiry: string;
  exitDate: string;
  returnDate: string;
  visaValidityType: "return_before" | "duration_days";
  returnToKsaBefore: string;
  durationDays: string | number;
  iqomahExpiryDate: string | null;
  daysRemainingInIqomah: number | null;
  visaValidityExceeded: boolean;
  pledgeAccepted: boolean;
  educationalVisaFileIds: string[];
  onCurrentExpiryDateChange: (val: string) => void;
  onExitDateChange: (val: string) => void;
  onReturnDateChange: (val: string) => void;
  onVisaValidityTypeChange: (val: "return_before" | "duration_days") => void;
  onReturnToKsaBeforeChange: (val: string) => void;
  onDurationDaysChange: (val: string) => void;
  onPledgeAcceptedChange: (val: boolean) => void;
  onEducationalVisaFileIdsChange: (val: string[]) => void;
  idPrefix: string;
  testIdPrefix?: string;
}

export function RequestImmigrationFields({
  requestType,
  currentExpiryDate,
  studentResidencyExpiry,
  exitDate,
  returnDate,
  visaValidityType,
  returnToKsaBefore,
  durationDays,
  iqomahExpiryDate,
  daysRemainingInIqomah,
  visaValidityExceeded,
  pledgeAccepted,
  educationalVisaFileIds,
  onCurrentExpiryDateChange,
  onExitDateChange,
  onReturnDateChange,
  onVisaValidityTypeChange,
  onReturnToKsaBeforeChange,
  onDurationDaysChange,
  onPledgeAcceptedChange,
  onEducationalVisaFileIdsChange,
  idPrefix,
  testIdPrefix = "",
}: RequestImmigrationFieldsProps) {
  const { t } = useI18n();
  const canonical = toCatalogServiceCode(requestType);

  if (canonical === "EXIT_REENTRY_VISA") {
    return (
      <RequestVisaFields
        requestType={requestType}
        studentResidencyExpiry={studentResidencyExpiry}
        exitDate={exitDate}
        returnDate={returnDate}
        visaValidityType={visaValidityType}
        returnToKsaBefore={returnToKsaBefore}
        durationDays={durationDays}
        iqomahExpiryDate={iqomahExpiryDate}
        daysRemainingInIqomah={daysRemainingInIqomah}
        visaValidityExceeded={visaValidityExceeded}
        onExitDateChange={onExitDateChange}
        onReturnDateChange={onReturnDateChange}
        onVisaValidityTypeChange={onVisaValidityTypeChange}
        onReturnToKsaBeforeChange={onReturnToKsaBeforeChange}
        onDurationDaysChange={onDurationDaysChange}
        idPrefix={idPrefix}
        testIdPrefix={testIdPrefix}
      />
    );
  }

  if (canonical === "RESIDENCY") {
    return (
      <div
        className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-4"
        data-testid={`${idPrefix}-residency-renewal-section`}
      >
        <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-primary/10 pb-2">
          <ShieldCheck className="h-4 w-4" />
          <span>{t("doc_residency_renewal_section")}</span>
        </div>

        <div className="space-y-1.5">
          <Label>
            {t("doc_current_expiry_date")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={currentExpiryDate}
            onChange={onCurrentExpiryDateChange}
            placeholder={t("doc_current_expiry_date")}
          />
        </div>

        <p className="type-meta text-slate-600 leading-relaxed">
          {t("iqomah_renewal_request_desc")}
        </p>
      </div>
    );
  }

  if (canonical === "FINAL_EXIT_VISA") {
    return (
      <div
        className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/50 p-4"
        data-testid={`${idPrefix}-final-exit-section`}
      >
        <div className="flex items-center gap-2 text-rose-700 font-semibold type-label border-b border-rose-200 pb-2">
          <ShieldAlert className="h-4 w-4" />
          <span>{t("doc_final_exit_section")}</span>
        </div>

        {/* Official Arabic Ta'ahhud Pledge Box */}
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <div className="type-label font-semibold text-amber-900">
            {t("doc_final_exit_pledge_heading")}
          </div>
          <p
            dir="rtl"
            className="text-base font-semibold leading-loose text-slate-900 text-start"
            data-testid={`${idPrefix}-final-exit-pledge-text`}
          >
            {FINAL_EXIT_PLEDGE_TEXT_AR}
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
          <Checkbox
            id={`${idPrefix}-final-exit-pledge`}
            checked={pledgeAccepted}
            onCheckedChange={(checked) => onPledgeAcceptedChange(checked === true)}
            data-testid={`${idPrefix}-final-exit-pledge-checkbox`}
            className="mt-0.5"
          />
          <Label
            htmlFor={`${idPrefix}-final-exit-pledge`}
            className="cursor-pointer font-medium type-body text-slate-800 leading-snug"
          >
            {t("doc_final_exit_pledge_checkbox")} <span className="text-rose-500">*</span>
          </Label>
        </div>
      </div>
    );
  }

  if (canonical === "VISITOR_ID_RENEWAL") {
    return (
      <div
        className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
        data-testid={`${idPrefix}-visitor-renewal-section`}
      >
        <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
          <FileCheck2 className="h-4 w-4" />
          <span>{t("doc_visitor_renewal_section")}</span>
        </div>

        <div className="space-y-1.5">
          <Label>
            {t("doc_current_expiry_date")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={currentExpiryDate}
            onChange={onCurrentExpiryDateChange}
            placeholder={t("doc_current_expiry_date")}
          />
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5" />
            <span>{t("doc_educational_visa_files")}</span>
            <span className="text-rose-500">*</span>
          </Label>

          <div className="space-y-2">
            {educationalVisaFileIds.map((fid, idx) => (
              <FileUpload
                key={`edvisa-${fid}-${idx}`}
                kind={`educational_visa_${idx + 1}`}
                value={fid}
                onChange={(newId) => {
                  const arr = [...educationalVisaFileIds];
                  if (newId) arr[idx] = newId;
                  else arr.splice(idx, 1);
                  onEducationalVisaFileIdsChange(arr);
                }}
                label={`${t("doc_educational_visa_add")} #${idx + 1}`}
              />
            ))}
            {educationalVisaFileIds.length < 5 && (
              <FileUpload
                key={`edvisa-new-${educationalVisaFileIds.length}`}
                kind={`educational_visa_new_${educationalVisaFileIds.length + 1}`}
                value={null}
                onChange={(newId) => {
                  if (newId && educationalVisaFileIds.length < 5) {
                    onEducationalVisaFileIdsChange([...educationalVisaFileIds, newId]);
                  }
                }}
                label={t("doc_educational_visa_add")}
              />
            )}
          </div>
          <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
        </div>
      </div>
    );
  }

  return null;
}
