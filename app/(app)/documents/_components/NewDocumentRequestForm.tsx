"use client";

import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShieldCheck } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";
import { NewRequestTypeSelect } from "./NewRequestTypeSelect";
import { NewRequestPassportFields } from "./NewRequestPassportFields";
import { NewRequestVisaFields } from "./NewRequestVisaFields";
import { NewRequestLetterFields } from "./NewRequestLetterFields";
import { NewRequestTicketFields } from "./NewRequestTicketFields";
import { NewRequestAttachments } from "./NewRequestAttachments";

export function NewDocumentRequestForm({ state }: { state: NewDocumentRequestState }) {
  const {
    handleSubmit,
    onSubmit,
    watchedRequestType,
    t,
    studentResidencyExpiry,
    register,
    onOpenChange,
    saving,
    hasActiveRequest,
    visaValidityExceeded,
    currentSettings,
    watchedAddressedTo,
    watchedAddressedToOther,
    watchedLetterLanguage,
    watchedDeliveryMethod,
  } = state;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2" data-testid="document-form">
      {/* Document Type Dropdown */}
      <NewRequestTypeSelect state={state} />

      {/* Dynamic Section: Update Passport (تحديث الجواز) */}
      <NewRequestPassportFields state={state} />

      {/* Dynamic Section: Exit/Re-entry Visa (تأشيرة خروج وعودة) */}
      <NewRequestVisaFields state={state} />

      {/* Dynamic Section: Letter of Enrollment (خطاب قيد) */}
      <NewRequestLetterFields state={state} />

      {/* Dynamic Section: Pembaruan Dokumen (Iqomah / Visa) */}
      {watchedRequestType === "iqomah_renewal" && (
        <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary font-semibold text-xs">
              <ShieldCheck className="h-4 w-4" />
              <span>{t("current_residency_expiry")}</span>
            </div>
            <div className="font-mono text-base font-bold text-slate-800">
              {studentResidencyExpiry}
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-primary/10">
            {t("iqomah_renewal_request_desc")}
          </p>
        </div>
      )}

      {/* Dynamic Section: Tiket Pulang (Return Ticket) with Real-Time Date Picker */}
      <NewRequestTicketFields state={state} />

      {/* Notes input */}
      <div className="space-y-1.5">
        <Label>{t("notes")}</Label>
        <Textarea rows={3} placeholder={t("notes")} {...register("notes")} />
      </div>

      {/* Attachment Form (Hidden for Return Ticket, Update Passport, Iqomah Renewal, and Letter of Enrollment) */}
      <NewRequestAttachments state={state} />

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          disabled={
            saving ||
            hasActiveRequest ||
            visaValidityExceeded ||
            (watchedRequestType === "return_ticket" && !currentSettings.is_ticket_window_open) ||
            (watchedRequestType === "letter_of_enrollment" &&
              (!watchedAddressedTo ||
                (watchedAddressedTo === "Other" && !watchedAddressedToOther?.trim()) ||
                !watchedLetterLanguage ||
                !watchedDeliveryMethod))
          }
          data-testid="document-submit"
        >
          {t("submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
