"use client";

import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShieldCheck } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditFormDataValues } from "../_lib/editDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";
import { EditRequestPassportFields } from "./EditRequestPassportFields";
import { EditRequestTicketFields } from "./EditRequestTicketFields";
import { EditRequestVisaFields } from "./EditRequestVisaFields";
import { EditRequestLetterFields } from "./EditRequestLetterFields";
import { EditRequestAttachments } from "./EditRequestAttachments";

export function EditDocumentRequestForm({
  state,
  onSubmit,
  watchedPassportFile,
  watchedDestination,
  watchedTripType,
  watchedDepartureDate,
  watchedReturnDate,
  studentResidencyExpiry,
  watchedVisaValidityType,
  watchedReturnToKsaBefore,
  iqomahExpiryDate,
  daysRemainingInIqomah,
  watchedDurationDays,
  visaValidityExceeded,
  watchedAddressedTo,
  watchedAddressedToOther,
  watchedLetterLanguage,
  watchedDeliveryMethod,
  watchedAttachments,
  doc,
}: {
  state: EditDocumentRequestState;
  onSubmit: (values: EditFormDataValues) => Promise<void>;
  watchedPassportFile: string | null;
  watchedDestination: string;
  watchedTripType: "one_way" | "round_trip";
  watchedDepartureDate: string;
  watchedReturnDate: string;
  studentResidencyExpiry: string;
  watchedVisaValidityType: "return_before" | "duration_days";
  watchedReturnToKsaBefore: string;
  iqomahExpiryDate: string | null;
  daysRemainingInIqomah: number | null;
  watchedDurationDays: string | number;
  visaValidityExceeded: boolean;
  watchedAddressedTo: string;
  watchedAddressedToOther: string;
  watchedLetterLanguage: "ar" | "en";
  watchedDeliveryMethod: "softcopy" | "hardcopy";
  watchedAttachments: string[];
  doc: DocumentRequestItem;
}) {
  const { handleSubmit, t, register, onOpenChange, saving } = state;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      {/* Dynamic Section: Update Passport */}
      <EditRequestPassportFields
        state={state}
        watchedPassportFile={watchedPassportFile}
        doc={doc}
      />

      {/* Dynamic Section: Return Ticket */}
      <EditRequestTicketFields
        state={state}
        watchedDestination={watchedDestination}
        watchedTripType={watchedTripType}
        watchedDepartureDate={watchedDepartureDate}
        watchedReturnDate={watchedReturnDate}
        doc={doc}
      />

      {/* Dynamic Section: Exit/Re-entry Visa */}
      <EditRequestVisaFields
        state={state}
        studentResidencyExpiry={studentResidencyExpiry}
        watchedVisaValidityType={watchedVisaValidityType}
        watchedReturnToKsaBefore={watchedReturnToKsaBefore}
        iqomahExpiryDate={iqomahExpiryDate}
        daysRemainingInIqomah={daysRemainingInIqomah}
        watchedDurationDays={watchedDurationDays}
        visaValidityExceeded={visaValidityExceeded}
        doc={doc}
      />

      {/* Dynamic Section: Letter of Enrollment (خطاب قيد) */}
      <EditRequestLetterFields
        state={state}
        watchedAddressedTo={watchedAddressedTo}
        watchedAddressedToOther={watchedAddressedToOther}
        watchedLetterLanguage={watchedLetterLanguage}
        watchedDeliveryMethod={watchedDeliveryMethod}
        doc={doc}
      />

      {/* Dynamic Section: Iqomah Renewal */}
      {doc.request_type === "iqomah_renewal" && (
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

      {/* Notes */}
      <div className="space-y-1.5">
        <Label>{t("notes")}</Label>
        <Textarea rows={3} placeholder={t("notes")} {...register("notes")} />
      </div>

      {/* Attachments for other types */}
      <EditRequestAttachments state={state} watchedAttachments={watchedAttachments} doc={doc} />

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          disabled={
            saving ||
            visaValidityExceeded ||
            (doc.request_type === "letter_of_enrollment" &&
              (!watchedAddressedTo ||
                (watchedAddressedTo === "Other" && !watchedAddressedToOther?.trim()) ||
                !watchedLetterLanguage ||
                !watchedDeliveryMethod))
          }
        >
          {saving ? t("updating") : t("save_changes")}
        </Button>
      </DialogFooter>
    </form>
  );
}
