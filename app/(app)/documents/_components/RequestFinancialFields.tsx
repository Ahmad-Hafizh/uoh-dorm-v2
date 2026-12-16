"use client";

import {
  Banknote,
  GraduationCap,
  HeartHandshake,
  Info,
  Paperclip,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import {
  buildDefaultStipendPetitionAr,
  toCatalogServiceCode,
  UOH_COLLEGES,
  UOH_STUDY_PROGRAMS,
} from "@/lib/documents/service-registry";
import { findUohStudyProgramByName } from "@/lib/catalog/study-programs";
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
  college: string;
  major: string;
  lastStipendReceived: string;
  requestReason: string;
  petitionText: string;
  studentNameForDraft?: string;
  universityIdForDraft?: string;
  aidReason: string;
  onIbanChange: (val: string) => void;
  onIbanFileIdChange: (val: string | null) => void;
  onSaveIbanToVaultChange: (val: boolean) => void;
  onGraduationCertificateFileIdChange: (val: string | null) => void;
  onStipendReasonChange: (val: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH") => void;
  onCollegeChange: (val: string) => void;
  onMajorChange: (val: string) => void;
  onLastStipendReceivedChange: (val: string) => void;
  onRequestReasonChange: (val: string) => void;
  onPetitionTextChange: (val: string) => void;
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
  college,
  major,
  lastStipendReceived,
  requestReason,
  petitionText,
  studentNameForDraft,
  universityIdForDraft,
  aidReason,
  onIbanChange,
  onIbanFileIdChange,
  onSaveIbanToVaultChange,
  onGraduationCertificateFileIdChange,
  onStipendReasonChange,
  onCollegeChange,
  onMajorChange,
  onLastStipendReceivedChange,
  onRequestReasonChange,
  onPetitionTextChange,
  onAidReasonChange,
  idPrefix,
}: RequestFinancialFieldsProps) {
  const { t, lang } = useI18n();
  const canonical = toCatalogServiceCode(requestType);

  if (
    canonical !== "ARRIVAL_ALLOWANCE" &&
    canonical !== "GRADUATION_ALLOWANCE" &&
    canonical !== "STIPEND_DISBURSEMENT" &&
    canonical !== "STUDENT_AID"
  ) {
    return null;
  }

  const handleAutoDraftPetition = (targetReason = stipendReason) => {
    const draft = buildDefaultStipendPetitionAr({
      stipendReason: targetReason,
      studentName: studentNameForDraft,
      universityId: universityIdForDraft,
      college,
      major,
      lastStipendReceived,
      requestReason,
    });
    onPetitionTextChange(draft);
  };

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
              onValueChange={(v) => {
                const next = v as "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH";
                onStipendReasonChange(next);
                if (next === "NEW_STUDENT_MONTHLY" && !petitionText.trim()) {
                  handleAutoDraftPetition(next);
                }
              }}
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

          {/* College & Major (Required for UoH QMS forms) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-stipend-college`}>
                {t("doc_stipend_college")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id={`${idPrefix}-stipend-college`}
                list={`${idPrefix}-uoh-colleges-list`}
                maxLength={120}
                value={college}
                onChange={(e) => onCollegeChange(e.target.value)}
                placeholder={t("doc_stipend_college_placeholder")}
                className="bg-white"
                data-testid={`${idPrefix}-stipend-college-input`}
              />
              <datalist id={`${idPrefix}-uoh-colleges-list`}>
                {UOH_COLLEGES.map((c) => (
                  <option
                    key={c.nameEn}
                    value={lang === "ar" ? c.nameAr : c.nameEn}
                  />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-stipend-major`}>
                {t("doc_stipend_major")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id={`${idPrefix}-stipend-major`}
                list={`${idPrefix}-uoh-programs-list`}
                maxLength={120}
                value={major}
                onChange={(e) => {
                  const val = e.target.value;
                  onMajorChange(val);
                  if (!college.trim()) {
                    const matched = findUohStudyProgramByName(val);
                    if (matched) {
                      onCollegeChange(lang === "ar" ? matched.collegeAr : matched.collegeEn);
                    }
                  }
                }}
                placeholder={t("doc_stipend_major_placeholder")}
                className="bg-white"
                data-testid={`${idPrefix}-stipend-major-input`}
              />
              <datalist id={`${idPrefix}-uoh-programs-list`}>
                {UOH_STUDY_PROGRAMS.map((p) => (
                  <option
                    key={p.code}
                    value={lang === "ar" ? p.nameAr : p.nameEn}
                  />
                ))}
              </datalist>
            </div>
          </div>

          {/* Backpay-specific fields (HU-QMS-F-15/40) */}
          {stipendReason === "BACKPAY_MULTI_MONTH" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={`${idPrefix}-stipend-last-received`}>
                  {t("doc_stipend_last_received")} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id={`${idPrefix}-stipend-last-received`}
                  maxLength={120}
                  value={lastStipendReceived}
                  onChange={(e) => onLastStipendReceivedChange(e.target.value)}
                  placeholder={t("doc_stipend_last_received_placeholder")}
                  className="bg-white"
                  data-testid={`${idPrefix}-stipend-last-received-input`}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`${idPrefix}-stipend-request-reason`}>
                  {t("doc_stipend_request_reason")} <span className="text-rose-500">*</span>
                </Label>
                <Textarea
                  id={`${idPrefix}-stipend-request-reason`}
                  rows={3}
                  maxLength={2000}
                  value={requestReason}
                  onChange={(e) => onRequestReasonChange(e.target.value)}
                  placeholder={t("doc_stipend_request_reason_placeholder")}
                  className="bg-white"
                  data-testid={`${idPrefix}-stipend-request-reason-input`}
                />
                {requestReason.trim().length > 0 && requestReason.trim().length < 10 && (
                  <p className="type-meta text-rose-600">{t("doc_stipend_reason_min_10")}</p>
                )}
              </div>
            </>
          )}

          {/* Official Arabic Petition Text (HU-QMS-F-15/30) */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor={`${idPrefix}-stipend-petition`}>
                {t("doc_stipend_petition_text")}{" "}
                {stipendReason === "NEW_STUDENT_MONTHLY" ? (
                  <span className="text-rose-500">*</span>
                ) : (
                  <span className="type-meta font-normal text-slate-500">({t("optional")})</span>
                )}
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2.5 type-meta text-primary gap-1"
                onClick={() => handleAutoDraftPetition(stipendReason)}
                data-testid={`${idPrefix}-stipend-autodraft-btn`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t("doc_stipend_autodraft_petition")}</span>
              </Button>
            </div>
            <Textarea
              id={`${idPrefix}-stipend-petition`}
              dir="rtl"
              rows={5}
              maxLength={3000}
              value={petitionText}
              onChange={(e) => onPetitionTextChange(e.target.value)}
              placeholder={t("doc_stipend_petition_placeholder")}
              className="bg-white text-start leading-relaxed"
              data-testid={`${idPrefix}-stipend-petition-input`}
            />
            {stipendReason === "NEW_STUDENT_MONTHLY" &&
              petitionText.trim().length > 0 &&
              petitionText.trim().length < 10 && (
                <p className="type-meta text-rose-600">{t("doc_stipend_petition_min_10")}</p>
              )}
            <p className="type-meta text-slate-500">{t("doc_stipend_petition_hint")}</p>
          </div>

          {/* Optional IBAN Attachment (reuses Vault BANK_IBAN_LETTER if present; never blocks new students) */}
          <div className="space-y-1.5">
            <p className="type-meta text-slate-500">{t("doc_stipend_iban_optional_hint")}</p>
            <IbanVaultField
              iban={iban}
              ibanFileId={ibanFileId}
              saveIbanToVault={saveIbanToVault}
              vaultBankIban={vaultBankIban}
              onIbanChange={onIbanChange}
              onIbanFileIdChange={onIbanFileIdChange}
              onSaveIbanToVaultChange={onSaveIbanToVaultChange}
              idPrefix={idPrefix}
              optional
            />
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
