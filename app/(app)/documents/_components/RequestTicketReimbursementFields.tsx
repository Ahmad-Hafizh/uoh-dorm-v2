"use client";

import { Paperclip, Receipt } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import FileUpload from "@/components/shared/FileUpload";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";
import type { StudentVaultDoc } from "../_lib/types";
import { IbanVaultField } from "./IbanVaultField";

export interface RequestTicketReimbursementFieldsProps {
  requestType: string;
  travelDate: string;
  paidAmount: string;
  paidCurrency: string;
  sarAmount: string;
  ticketFileId: string | null;
  iban: string;
  ibanFileId: string | null;
  saveIbanToVault: boolean;
  vaultBankIban?: StudentVaultDoc | null;
  onTravelDateChange: (val: string) => void;
  onPaidAmountChange: (val: string) => void;
  onPaidCurrencyChange: (val: string) => void;
  onSarAmountChange: (val: string) => void;
  onTicketFileIdChange: (val: string | null) => void;
  onIbanChange: (val: string) => void;
  onIbanFileIdChange: (val: string | null) => void;
  onSaveIbanToVaultChange: (val: boolean) => void;
  idPrefix: string;
}

export function RequestTicketReimbursementFields({
  requestType,
  travelDate,
  paidAmount,
  paidCurrency,
  sarAmount,
  ticketFileId,
  iban,
  ibanFileId,
  saveIbanToVault,
  vaultBankIban,
  onTravelDateChange,
  onPaidAmountChange,
  onPaidCurrencyChange,
  onSarAmountChange,
  onTicketFileIdChange,
  onIbanChange,
  onIbanFileIdChange,
  onSaveIbanToVaultChange,
  idPrefix,
}: RequestTicketReimbursementFieldsProps) {
  const { t } = useI18n();
  if (toCatalogServiceCode(requestType) !== "TICKET_REIMBURSEMENT") return null;

  return (
    <div
      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      data-testid={`${idPrefix}-ticket-reimbursement-section`}
    >
      <div className="flex items-center gap-2 text-primary font-semibold type-label border-b border-slate-200 pb-2">
        <Receipt className="h-4 w-4" />
        <span>{t("doc_reimbursement_section")}</span>
      </div>

      {/* Travel Date */}
      <div className="space-y-1.5">
        <Label>
          {t("doc_travel_date")} <span className="text-rose-500">*</span>
        </Label>
        <DatePicker
          value={travelDate}
          onChange={onTravelDateChange}
          placeholder={t("doc_travel_date")}
        />
      </div>

      {/* Paid Amount + Currency + SAR Amount */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-paid-amount`}>
            {t("doc_paid_amount")} <span className="text-rose-500">*</span>
          </Label>
          <Input
            id={`${idPrefix}-paid-amount`}
            dir="ltr"
            type="number"
            step="0.01"
            min="0.01"
            value={paidAmount}
            onChange={(e) => onPaidAmountChange(e.target.value)}
            className="text-start tabular-nums"
            placeholder="0.00"
            data-testid={`${idPrefix}-paid-amount-input`}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-paid-currency`}>
            {t("doc_paid_currency")} <span className="text-rose-500">*</span>
          </Label>
          <Input
            id={`${idPrefix}-paid-currency`}
            dir="ltr"
            maxLength={10}
            value={paidCurrency}
            onChange={(e) => onPaidCurrencyChange(e.target.value.toUpperCase())}
            className="text-start font-mono uppercase"
            placeholder="USD"
            data-testid={`${idPrefix}-paid-currency-input`}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-sar-amount`}>
            {t("doc_sar_amount")} <span className="text-rose-500">*</span>
          </Label>
          <Input
            id={`${idPrefix}-sar-amount`}
            dir="ltr"
            type="number"
            step="0.01"
            min="0.01"
            value={sarAmount}
            onChange={(e) => onSarAmountChange(e.target.value)}
            className="text-start tabular-nums"
            placeholder="0.00"
            data-testid={`${idPrefix}-sar-amount-input`}
          />
        </div>
      </div>

      {/* Ticket / Invoice File */}
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5">
          <Paperclip className="h-3.5 w-3.5" />
          <span>{t("doc_ticket_invoice_file")}</span>
          <span className="text-rose-500">*</span>
        </Label>
        <FileUpload
          kind="ticket_invoice"
          value={ticketFileId}
          onChange={onTicketFileIdChange}
          label={t("doc_ticket_invoice_file")}
        />
        <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
      </div>

      {/* Reusable Saudi IBAN Vault Field */}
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
    </div>
  );
}
