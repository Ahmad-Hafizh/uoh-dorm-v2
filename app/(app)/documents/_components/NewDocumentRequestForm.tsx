"use client";

import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ShieldCheck } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";
import { NewRequestTypeSelect } from "./NewRequestTypeSelect";
import { RequestPassportFields } from "./RequestPassportFields";
import { RequestVisaFields } from "./RequestVisaFields";
import { RequestLetterFields } from "./RequestLetterFields";
import { RequestTicketFields } from "./RequestTicketFields";
import { RequestAttachmentsFields } from "./RequestAttachmentsFields";

export function NewDocumentRequestForm({ state }: { state: NewDocumentRequestState }) {
  const {
    handleSubmit,
    onSubmit,
    watchedRequestType,
    t,
    studentResidencyExpiry,
    register,
    watch,
    setValue,
    errors,
    onOpenChange,
    saving,
    hasActiveRequest,
    visaValidityExceeded,
    currentSettings,
    watchedDestination,
    watchedTripType,
    watchedDepartureDate,
    watchedReturnDate,
    watchedAttachments,
    watchedPassportFile,
    watchedVisaValidityType,
    watchedReturnToKsaBefore,
    watchedDurationDays,
    iqomahExpiryDate,
    daysRemainingInIqomah,
    watchedAddressedTo,
    watchedAddressedToOther,
    watchedLetterLanguage,
    watchedDeliveryMethod,
  } = state;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2" data-testid="document-form">
      {/* Document Type Dropdown */}
      <NewRequestTypeSelect state={state} />

      {/* Dynamic Section: Update Passport */}
      <RequestPassportFields
        requestType={watchedRequestType}
        passportNumberField={register("new_passport_number", {
          required: watchedRequestType === "update_passport",
        })}
        issuingOfficeField={register("issuing_office", {
          required: watchedRequestType === "update_passport",
        })}
        dateOfIssue={watch("date_of_issue")}
        dateOfExpiry={watch("date_of_expiry")}
        passportFile={watchedPassportFile}
        onDateOfIssueChange={(d) => setValue("date_of_issue", d, { shouldValidate: true })}
        onDateOfExpiryChange={(d) => setValue("date_of_expiry", d, { shouldValidate: true })}
        onPassportFileChange={(id) => setValue("passport_file", id)}
        fileRequired
      />

      {/* Dynamic Section: Exit/Re-entry Visa */}
      <RequestVisaFields
        requestType={watchedRequestType}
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
        idPrefix="new"
      />

      {/* Dynamic Section: Letter of Enrollment */}
      <RequestLetterFields
        requestType={watchedRequestType}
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
        idPrefix="new"
      />

      {/* Dynamic Section: Iqomah / Student Visa Renewal */}
      {watchedRequestType === "iqomah_renewal" && (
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

      {/* Dynamic Section: Return Ticket */}
      <RequestTicketFields
        requestType={watchedRequestType}
        destination={watchedDestination}
        tripType={watchedTripType}
        departureDate={watchedDepartureDate}
        returnDate={watchedReturnDate}
        onDestinationChange={(val) => setValue("destination", val, { shouldValidate: true })}
        onTripTypeChange={(val) => setValue("trip_type", val)}
        onDepartureDateChange={(d) => setValue("departure_date", d, { shouldValidate: true })}
        onReturnDateChange={(d) => setValue("return_date", d, { shouldValidate: true })}
        idPrefix="new"
        checkTicketWindow
        isTicketWindowOpen={currentSettings.is_ticket_window_open}
        showAutoFileNote
        destinationError={Boolean(errors.destination)}
        departureDateError={Boolean(errors.departure_date)}
      />

      {/* Notes input */}
      <div className="space-y-1.5">
        <Label>{t("notes")}</Label>
        <Textarea rows={3} placeholder={t("notes")} {...register("notes")} />
      </div>

      {/* Attachment Form */}
      <RequestAttachmentsFields
        requestType={watchedRequestType}
        attachments={watchedAttachments}
        onAttachmentsChange={(arr) => setValue("attachment_file_ids", arr)}
        kindPrefix="attachment"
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
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{t("submit")}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
