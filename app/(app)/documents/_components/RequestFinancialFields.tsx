"use client";

import { Banknote, GraduationCap, HeartHandshake, Info, Paperclip, Wallet } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";
import type { StudentVaultDoc } from "../_lib/types";
import { IbanVaultField } from "./IbanVaultField";

export interface RequestFinancialFieldsProps {
  requestType: string;
  iban: string;
  ibanFileId: string | null;
  saveIbanToVault: boolean;
  vaultBankIban?: StudentVaultDoc | null;
  graduationCertificateFileId: string | null;
  stipendReason: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH";
  aidReason: string;
  onIbanChange: (val: string) => void;
  onIbanFileIdChange: (val: string | null) => void;
  onSaveIbanToVaultChange: (val: boolean) => void;
  onGraduationCertificateFileIdChange: (val: string | null) => void;
  onStipendReasonChange: (val: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH") => void;
  onAidReasonChange: (val: string) => void;
  idPrefix: string;
}

export function RequestFinancialFields({
  requestType,
  iban,
  ibanFileId,
  saveIbanToVault,
  vaultBankIban,
  graduationCertificateFileId,
  stipendReason,
  aidReason,
  onIbanChange,
  onIbanFileIdChange,
  onSaveIbanToVaultChange,
  onGraduationCertificateFileIdChange,
  onStipendReasonChange,
  onAidReasonChange,
  idPrefix,
}: RequestFinancialFieldsProps) {
  const { t } = useI18n();
  const canonical = toCatalogServiceCode(requestType);

  if (
    canonical !== "ARRIVAL_ALLOWANCE" &&
    canonical !== "GRADUATION_ALLOWANCE" &&
    canonical !== "STIPEND_DISBURSEMENT" &&
    canonical !== "STUDENT_AID"
  ) {
    return null;
  }

  return (
    <div
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid={`${idPrefix}-financial-section`}
    >
      {canonical === "ARRIVAL_ALLOWANCE" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <Banknote className="h-4 w-4" />
            <span>{t("doc_arrival_allowance_section")}</span>
          </div>
          <Alert size="slim" className="border-blue-200 bg-blue-50/70 text-blue-950">
            <Info className="h-4 w-4 text-primary" />
            <AlertDescription className="type-meta text-blue-900 leading-relaxed">
              {t("doc_arrival_allowance_notice")}
            </AlertDescription>
          </Alert>
          <IbanVaultField
            iban={iban}
            ibanFileId={ibanFileId}
            saveIbanToVault={saveIbanToVault}
            vaultBankIban={vaultBankIban}
            onIbanChange={onIbanChange}
            onIbanFileIdChange={onIbanFileIdChange}
            onSaveIbanToVaultChange={onSaveIbanToVaultChange}
            idPrefix={idPrefix}
          />
        </>
      )}

      {canonical === "GRADUATION_ALLOWANCE" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <GraduationCap className="h-4 w-4" />
            <span>{t("doc_graduation_allowance_section")}</span>
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              <span>{t("doc_graduation_cert_file")}</span>
              <span className="text-rose-500">*</span>
            </Label>
            <FileUpload
              kind="graduation_certificate"
              value={graduationCertificateFileId}
              onChange={onGraduationCertificateFileIdChange}
              label={t("doc_graduation_cert_file")}
            />
            <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
          </div>
          <IbanVaultField
            iban={iban}
            ibanFileId={ibanFileId}
            saveIbanToVault={saveIbanToVault}
            vaultBankIban={vaultBankIban}
            onIbanChange={onIbanChange}
            onIbanFileIdChange={onIbanFileIdChange}
            onSaveIbanToVaultChange={onSaveIbanToVaultChange}
            idPrefix={idPrefix}
          />
        </>
      )}

      {canonical === "STIPEND_DISBURSEMENT" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <Wallet className="h-4 w-4" />
            <span>{t("doc_stipend_section")}</span>
          </div>
          <div className="space-y-2">
            <Label>
              {t("doc_stipend_reason")} <span className="text-rose-500">*</span>
            </Label>
            <RadioGroup
              value={stipendReason}
              onValueChange={(v) =>
                onStipendReasonChange(v as "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH")
              }
              className="flex flex-col gap-2.5 pt-1"
              data-testid={`${idPrefix}-stipend-reason-radio`}
            >
              <label
                htmlFor={`${idPrefix}-stipend-new`}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3 cursor-pointer hover:border-primary/40"
              >
                <RadioGroupItem value="NEW_STUDENT_MONTHLY" id={`${idPrefix}-stipend-new`} />
                <span className="type-body text-slate-800">{t("doc_stipend_new_student")}</span>
              </label>
              <label
                htmlFor={`${idPrefix}-stipend-backpay`}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3 cursor-pointer hover:border-primary/40"
              >
                <RadioGroupItem value="BACKPAY_MULTI_MONTH" id={`${idPrefix}-stipend-backpay`} />
                <span className="type-body text-slate-800">{t("doc_stipend_backpay")}</span>
              </label>
            </RadioGroup>
          </div>
        </>
      )}

      {canonical === "STUDENT_AID" && (
        <>
          <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
            <HeartHandshake className="h-4 w-4" />
            <span>{t("doc_student_aid_section")}</span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-aid-reason`}>
              {t("doc_aid_reason")} <span className="text-rose-500">*</span>
            </Label>
            <Textarea
              id={`${idPrefix}-aid-reason`}
              rows={3}
              value={aidReason}
              onChange={(e) => onAidReasonChange(e.target.value)}
              placeholder={t("doc_aid_reason_placeholder")}
              data-testid={`${idPrefix}-aid-reason-input`}
            />
            {aidReason.trim().length > 0 && aidReason.trim().length < 5 && (
              <p className="type-meta text-rose-600">{t("doc_reason_min_length")}</p>
            )}
          </div>
          <IbanVaultField
            iban={iban}
            ibanFileId={ibanFileId}
            saveIbanToVault={saveIbanToVault}
            vaultBankIban={vaultBankIban}
            onIbanChange={onIbanChange}
            onIbanFileIdChange={onIbanFileIdChange}
            onSaveIbanToVaultChange={onSaveIbanToVaultChange}
            idPrefix={idPrefix}
          />
        </>
      )}
    </div>
  );
}
