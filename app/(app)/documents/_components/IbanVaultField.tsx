"use client";

import { useState } from "react";
import { CheckCircle2, Landmark, Paperclip, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import FileUpload from "@/components/shared/FileUpload";
import FilePreview from "@/components/shared/FilePreview";
import { useI18n } from "@/context/I18nContext";
import { normalizeSaudiIban, SAUDI_IBAN_REGEX } from "@/lib/documents/service-registry";
import type { StudentVaultDoc } from "../_lib/types";

export interface IbanVaultFieldProps {
  iban: string;
  ibanFileId: string | null;
  saveIbanToVault: boolean;
  vaultBankIban?: StudentVaultDoc | null;
  onIbanChange: (val: string) => void;
  onIbanFileIdChange: (val: string | null) => void;
  onSaveIbanToVaultChange: (val: boolean) => void;
  idPrefix?: string;
  optional?: boolean;
}

export function IbanVaultField({
  iban,
  ibanFileId,
  saveIbanToVault,
  vaultBankIban,
  onIbanChange,
  onIbanFileIdChange,
  onSaveIbanToVaultChange,
  idPrefix = "doc",
  optional = false,
}: IbanVaultFieldProps) {
  const { t } = useI18n();
  const [uploadNewLetter, setUploadNewLetter] = useState(false);

  const normalizedIban = normalizeSaudiIban(iban || "");
  const isIbanInvalid = Boolean(normalizedIban) && !SAUDI_IBAN_REGEX.test(normalizedIban);

  const vaultFileId = vaultBankIban?.fileId ?? null;
  const isUsingVaultFile = Boolean(vaultFileId && ibanFileId === vaultFileId && !uploadNewLetter);

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 type-label font-semibold text-slate-800">
          <Landmark className="h-3.5 w-3.5 text-primary" />
          <span>{t("doc_iban_label")}</span>
          {optional && (
            <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 type-badge font-medium text-slate-600">
              {t("optional")}
            </span>
          )}
        </div>
        {vaultBankIban?.number && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 type-badge font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            <span>{t("doc_iban_vault_reused")}</span>
          </span>
        )}
      </div>

      {/* Saudi IBAN Input */}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-iban-input`}>
          {t("doc_iban_label")}{" "}
          {!optional && <span className="text-rose-500">*</span>}
        </Label>
        <Input
          id={`${idPrefix}-iban-input`}
          dir="ltr"
          maxLength={28}
          placeholder={t("doc_iban_placeholder")}
          value={iban}
          onChange={(e) => onIbanChange(e.target.value.toUpperCase())}
          className="text-start font-mono tabular-nums uppercase"
          data-testid="iban-input"
        />
        {isIbanInvalid && <p className="type-meta text-rose-600">{t("doc_iban_invalid")}</p>}
      </div>

      {/* IBAN Letter File (reuse Vault or upload new) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5" />
            <span>{t("doc_iban_letter_label")}</span>
            {!optional && <span className="text-rose-500">*</span>}
          </Label>
          {vaultFileId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 type-meta text-primary"
              onClick={() => {
                if (uploadNewLetter) {
                  setUploadNewLetter(false);
                  onIbanFileIdChange(vaultFileId);
                } else {
                  setUploadNewLetter(true);
                  onIbanFileIdChange(null);
                }
              }}
            >
              <Upload className="h-3 w-3" />
              <span>
                {uploadNewLetter ? t("doc_iban_use_vault") : t("doc_iban_upload_new")}
              </span>
            </Button>
          )}
        </div>

        {isUsingVaultFile && vaultFileId ? (
          <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5">
            <div className="type-meta font-medium text-emerald-800">{t("doc_iban_use_vault")}</div>
            <FilePreview fileId={vaultFileId} />
          </div>
        ) : (
          <>
            <FileUpload
              kind="iban_letter"
              value={ibanFileId}
              onChange={(fid) => onIbanFileIdChange(fid)}
              label={t("doc_iban_letter_label")}
            />
            <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
          </>
        )}
      </div>

      {/* Save IBAN to Vault Checkbox */}
      <div className="flex items-start gap-2.5 pt-1">
        <Checkbox
          id={`${idPrefix}-save-iban-vault`}
          checked={saveIbanToVault}
          onCheckedChange={(checked) => onSaveIbanToVaultChange(checked === true)}
          data-testid="save-iban-to-vault-checkbox"
          className="mt-0.5"
        />
        <Label
          htmlFor={`${idPrefix}-save-iban-vault`}
          className="cursor-pointer font-normal type-meta text-slate-700 leading-snug"
        >
          {t("doc_iban_save_to_vault")}
        </Label>
      </div>
    </div>
  );
}
