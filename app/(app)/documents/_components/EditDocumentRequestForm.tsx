"use client";

import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ShieldCheck } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditFormDataValues } from "../_lib/editDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";
import { RequestPassportFields } from "./RequestPassportFields";
import { RequestTicketFields } from "./RequestTicketFields";
import { RequestVisaFields } from "./RequestVisaFields";
import { RequestLetterFields } from "./RequestLetterFields";
import { RequestAttachmentsFields } from "./RequestAttachmentsFields";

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
  const { handleSubmit, t, register, watch, setValue, onOpenChange, saving } = state;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      {/* Dynamic Section: Update Passport */}
      <RequestPassportFields
        requestType={doc.request_type}
        passportNumberField={register("new_passport_number", { required: true })}
        issuingOfficeField={register("issuing_office", { required: true })}
        dateOfIssue={watch("date_of_issue")}
        dateOfExpiry={watch("date_of_expiry")}
        passportFile={watchedPassportFile}
        onDateOfIssueChange={(d) => setValue("date_of_issue", d, { shouldValidate: true })}
        onDateOfExpiryChange={(d) => setValue("date_of_expiry", d, { shouldValidate: true })}
        onPassportFileChange={(id) => setValue("passport_file", id)}
        fileRequired={false}
      />

      {/* Dynamic Section: Return Ticket */}
      <RequestTicketFields
        requestType={doc.request_type}
        destination={watchedDestination}
        tripType={watchedTripType}
        departureDate={watchedDepartureDate}
        returnDate={watchedReturnDate}
        onDestinationChange={(val) => setValue("destination", val, { shouldValidate: true })}
        onTripTypeChange={(val) => setValue("trip_type", val)}
        onDepartureDateChange={(d) => setValue("departure_date", d, { shouldValidate: true })}
        onReturnDateChange={(d) => setValue("return_date", d, { shouldValidate: true })}
        idPrefix="edit"
      />

      {/* Dynamic Section: Exit/Re-entry Visa */}
      <RequestVisaFields
        requestType={doc.request_type}
        studentResidencyExpiry={studentResidencyExpiry}
        visaValidityType={watchedVisaValidityType}
        returnToKsaBefore={watchedReturnToKsaBefore}
        durationDays={watchedDurationDays}
        iqomahExpiryDate={iqomahExpiryDate}
        daysRemainingInIqomah={daysRemainingInIqomah}
        visaValidityExceeded={visaValidityExceeded}
        onVisaValidityTypeChange={(v) => setValue("visa_validity_type", v)}
        onReturnToKsaBeforeChange={(d) =>
          setValue("return_to_ksa_before", d, { shouldValidate: true })
        }
        onDurationDaysChange={(v) => setValue("duration_days", v)}
        idPrefix="edit"
        testIdPrefix="edit-"
      />

      {/* Dynamic Section: Letter of Enrollment */}
      <RequestLetterFields
        requestType={doc.request_type}
        addressedTo={watchedAddressedTo}
        addressedToOther={watchedAddressedToOther}
        letterLanguage={watchedLetterLanguage}
        deliveryMethod={watchedDeliveryMethod}
        onAddressedToChange={(val) => setValue("addressed_to", val, { shouldValidate: true })}
        onAddressedToOtherChange={(val) =>
          setValue("addressed_to_other", val, { shouldValidate: true })
        }
        onLetterLanguageChange={(val) => setValue("letter_language", val, { shouldValidate: true })}
        onDeliveryMethodChange={(val) => setValue("delivery_method", val, { shouldValidate: true })}
        idPrefix="edit"
        testIdPrefix="edit-"
      />

      {/* Dynamic Section: Iqomah Renewal */}
      {doc.request_type === "iqomah_renewal" && (
        <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary font-semibold text-xs">
              <ShieldCheck className="h-4 w-4" />
              <span>{t("current_residency_expiry")}</span>
            </div>
            <div dir="ltr" className="inline-block font-mono text-base font-bold text-slate-800 tabular-nums">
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
      <RequestAttachmentsFields
        requestType={doc.request_type}
        attachments={watchedAttachments}
        onAttachmentsChange={(arr) => setValue("attachment_file_ids", arr)}
        kindPrefix="edit-att"
      />

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={saving}
          className="w-full sm:w-auto"
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          className="w-full sm:w-auto"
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
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{saving ? t("updating") : t("save_changes")}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
