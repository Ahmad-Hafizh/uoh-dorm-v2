"use client";

import { Car, Paperclip } from "lucide-react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";

export interface RequestCarPurchaseFieldsProps {
  requestType: string;
  hasInternationalLicense: boolean;
  internationalLicenseFileId: string | null;
  onHasInternationalLicenseChange: (val: boolean) => void;
  onInternationalLicenseFileIdChange: (val: string | null) => void;
  idPrefix: string;
}

export function RequestCarPurchaseFields({
  requestType,
  hasInternationalLicense,
  internationalLicenseFileId,
  onHasInternationalLicenseChange,
  onInternationalLicenseFileIdChange,
  idPrefix,
}: RequestCarPurchaseFieldsProps) {
  const { t } = useI18n();
  if (toCatalogServiceCode(requestType) !== "CAR_PURCHASE_LETTER") return null;

  return (
    <div
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid={`${idPrefix}-car-purchase-section`}
    >
      <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
        <Car className="h-4 w-4" />
        <span>{t("doc_car_purchase_section")}</span>
      </div>

      <div className="space-y-2">
        <Label>
          {t("doc_has_international_license")} <span className="text-rose-500">*</span>
        </Label>
        <RadioGroup
          value={hasInternationalLicense ? "yes" : "no"}
          onValueChange={(v) => {
            const next = v === "yes";
            onHasInternationalLicenseChange(next);
            if (!next) onInternationalLicenseFileIdChange(null);
          }}
          className="flex flex-wrap gap-4 pt-1"
          data-testid={`${idPrefix}-intl-license-radio`}
        >
          <label
            htmlFor={`${idPrefix}-lic-yes`}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 cursor-pointer hover:border-primary/40"
          >
            <RadioGroupItem value="yes" id={`${idPrefix}-lic-yes`} />
            <span className="type-body text-slate-800">{t("doc_yes")}</span>
          </label>
          <label
            htmlFor={`${idPrefix}-lic-no`}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 cursor-pointer hover:border-primary/40"
          >
            <RadioGroupItem value="no" id={`${idPrefix}-lic-no`} />
            <span className="type-body text-slate-800">{t("doc_no")}</span>
          </label>
        </RadioGroup>
      </div>

      {hasInternationalLicense && (
        <div className="space-y-1.5">
          <Label className="flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5" />
            <span>{t("doc_international_license_file")}</span>
          </Label>
          <FileUpload
            kind="international_license"
            value={internationalLicenseFileId}
            onChange={onInternationalLicenseFileIdChange}
            label={t("doc_international_license_file")}
          />
          <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
        </div>
      )}
    </div>
  );
}
