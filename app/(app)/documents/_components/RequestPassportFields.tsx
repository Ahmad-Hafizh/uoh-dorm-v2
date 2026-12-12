"use client";

import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import FileUpload from "@/components/shared/FileUpload";
import { CreditCard, Paperclip } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";

export interface RequestPassportFieldsProps {
  requestType: string;
  passportNumberField: UseFormRegisterReturn;
  issuingOfficeField: UseFormRegisterReturn;
  dateOfIssue: string;
  dateOfExpiry: string;
  passportFile: string | null;
  onDateOfIssueChange: (val: string) => void;
  onDateOfExpiryChange: (val: string) => void;
  onPassportFileChange: (val: string | null) => void;
  fileRequired?: boolean;
}

export function RequestPassportFields({
  requestType,
  passportNumberField,
  issuingOfficeField,
  dateOfIssue,
  dateOfExpiry,
  passportFile,
  onDateOfIssueChange,
  onDateOfExpiryChange,
  onPassportFileChange,
  fileRequired = true,
}: RequestPassportFieldsProps) {
  const { t } = useI18n();
  if (toCatalogServiceCode(requestType) !== "PASSPORT") return null;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
        <CreditCard className="h-4 w-4" />
        <span>{t("update_passport")}</span>
      </div>

      {/* 1. New Passport Number */}
      <div className="space-y-1.5">
        <Label>
          {t("new_passport_number")} <span className="text-rose-500">*</span>
        </Label>
        <Input
          dir="ltr"
          className="text-start tabular-nums"
          placeholder="e.g. A12345678"
          required
          {...passportNumberField}
          data-testid="new-passport-number-input"
        />
      </div>

      {/* 2 & 3. Issue Date & Expiry Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>
            {t("date_of_issue")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={dateOfIssue}
            onChange={onDateOfIssueChange}
            placeholder={t("date_of_issue")}
          />
        </div>
        <div className="space-y-1.5">
          <Label>
            {t("date_of_expiry")} <span className="text-rose-500">*</span>
          </Label>
          <DatePicker
            value={dateOfExpiry}
            onChange={onDateOfExpiryChange}
            placeholder={t("date_of_expiry")}
          />
        </div>
      </div>

      {/* 4. Issuing Office */}
      <div className="space-y-1.5">
        <Label>
          {t("issuing_office")} <span className="text-rose-500">*</span>
        </Label>
        <Input
          placeholder={t("issuing_office_placeholder")}
          required
          {...issuingOfficeField}
          data-testid="passport-issuing-office-input"
        />
      </div>

      {/* 5. Passport File Upload */}
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5">
          <Paperclip className="h-3.5 w-3.5" />
          <span>{t("new_passport_file")}</span>
          {fileRequired && <span className="text-rose-500">*</span>}
        </Label>
        <FileUpload
          kind="passport"
          value={passportFile}
          onChange={onPassportFileChange}
          label={t("new_passport_file")}
        />
        <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
      </div>
    </div>
  );
}
