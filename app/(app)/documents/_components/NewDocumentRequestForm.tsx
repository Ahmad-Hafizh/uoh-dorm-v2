"use client";

import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";
import { NewRequestTypeSelect } from "./NewRequestTypeSelect";
import { IdentityPreflightCard } from "./IdentityPreflightCard";
import { RequestTicketFields } from "./RequestTicketFields";
import { RequestTicketReimbursementFields } from "./RequestTicketReimbursementFields";
import { RequestFinancialFields } from "./RequestFinancialFields";
import { RequestImmigrationFields } from "./RequestImmigrationFields";
import { RequestAcademicFields } from "./RequestAcademicFields";
import { RequestCarPurchaseFields } from "./RequestCarPurchaseFields";
import { RequestPassportFields } from "./RequestPassportFields";
import { RequestLetterFields } from "./RequestLetterFields";
import { RequestAttachmentsFields } from "./RequestAttachmentsFields";

export function NewDocumentRequestForm({ state }: { state: NewDocumentRequestState }) {
  const {
    handleSubmit,
    onSubmit,
    canonicalCode,
    step,
    postTicketSuccess,
    applyForVisaFromTicket,
    t,
    currentContext,
    currentProfile,
    reloadContext,
    selectedServiceMeta,
    studentResidencyExpiry,
    register,
    watch,
    setValue,
    errors,
    onOpenChange,
    saving,
    hasActiveRequest,
    softBlockReason,
    missingIdentityVaultDocs,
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

  // Post-ticket Exit/Re-Entry Visa 1-click CTA for Iqomah holders
  if (postTicketSuccess) {
    return (
      <div
        className="space-y-4 py-2"
        data-testid="post-ticket-visa-cta-card"
      >
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="type-section-title font-bold text-emerald-950">
                {t("doc_post_ticket_title")}
              </h3>
              <p className="type-body text-emerald-900 leading-relaxed">
                {t("doc_post_ticket_desc")}
              </p>
              <div
                dir="ltr"
                className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white border border-emerald-200 px-3 py-1 type-meta font-semibold text-emerald-800 tabular-nums mt-1"
              >
                <span>{postTicketSuccess.exit_date}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span>{postTicketSuccess.return_date}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {t("doc_post_ticket_done")}
          </Button>
          <Button
            type="button"
            onClick={applyForVisaFromTicket}
            className="w-full sm:w-auto gap-1.5"
            data-testid="post-ticket-apply-visa-btn"
          >
            <span>{t("doc_post_ticket_visa_cta")}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
          </Button>
        </DialogFooter>
      </div>
    );
  }

  // Step 0: 5-Category Service Hub Picker
  if (step === "PICKER") {
    return (
      <div className="space-y-4 pt-1">
        <NewRequestTypeSelect state={state} />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
        </DialogFooter>
      </div>
    );
  }

  const isSubmitDisabled =
    saving ||
    hasActiveRequest ||
    Boolean(softBlockReason) ||
    missingIdentityVaultDocs ||
    visaValidityExceeded ||
    (canonicalCode === "FINAL_EXIT_VISA" && !watch("pledge_accepted")) ||
    (canonicalCode === "LETTER_OF_ENROLLMENT" &&
      (!watchedAddressedTo ||
        (watchedAddressedTo === "Other" && !watchedAddressedToOther?.trim()) ||
        !watchedLetterLanguage ||
        !watchedDeliveryMethod));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1" data-testid="document-form">
      {/* Selected Service Header + Soft-Block / Active Request Alert */}
      <NewRequestTypeSelect state={state} />

      {/* Step 1: Auto Identity Pre-Flight Card */}
      <IdentityPreflightCard
        documentsContext={currentContext}
        studentProfile={currentProfile}
        requiresIdentityVaultDocs={Boolean(selectedServiceMeta?.requiresIdentityVaultDocs)}
        onReloadContext={reloadContext}
      />

      {/* Step 2: Dynamic Form Fields for Selected Service */}
      <RequestTicketFields
        requestType={canonicalCode}
        destination={watchedDestination}
        destinationCountry={watch("destination_country")}
        destinationAirportCode={watch("destination_airport_code")}
        itinerary={watch("itinerary")}
        tripType={watchedTripType}
        departureDate={watchedDepartureDate}
        returnDate={watchedReturnDate}
        onDestinationChange={(val) => setValue("destination", val, { shouldValidate: true })}
        onDestinationCountryChange={(val) => setValue("destination_country", val)}
        onDestinationAirportCodeChange={(val) => setValue("destination_airport_code", val)}
        onItineraryChange={(val) => setValue("itinerary", val)}
        onTripTypeChange={(val) => setValue("trip_type", val)}
        onDepartureDateChange={(d) => setValue("departure_date", d, { shouldValidate: true })}
        onReturnDateChange={(d) => setValue("return_date", d, { shouldValidate: true })}
        idPrefix="new"
        checkTicketWindow={false}
        isTicketWindowOpen={currentSettings.is_ticket_window_open}
        recentCompletedTickets={currentContext?.recentCompletedTickets ?? 0}
        showAutoFileNote
        destinationError={Boolean(errors.destination)}
        departureDateError={Boolean(errors.departure_date)}
      />

      <RequestTicketReimbursementFields
        requestType={canonicalCode}
        travelDate={watch("travel_date")}
        paidAmount={watch("paid_amount")}
        paidCurrency={watch("paid_currency")}
        sarAmount={watch("sar_amount")}
        ticketFileId={watch("ticket_file_id")}
        iban={watch("iban")}
        ibanFileId={watch("iban_file_id")}
        saveIbanToVault={watch("save_iban_to_vault")}
        vaultBankIban={currentContext?.vault.bankIban}
        onTravelDateChange={(val) => setValue("travel_date", val)}
        onPaidAmountChange={(val) => setValue("paid_amount", val)}
        onPaidCurrencyChange={(val) => setValue("paid_currency", val)}
        onSarAmountChange={(val) => setValue("sar_amount", val)}
        onTicketFileIdChange={(val) => setValue("ticket_file_id", val)}
        onIbanChange={(val) => setValue("iban", val)}
        onIbanFileIdChange={(val) => setValue("iban_file_id", val)}
        onSaveIbanToVaultChange={(val) => setValue("save_iban_to_vault", val)}
        idPrefix="new"
      />

      <RequestFinancialFields
        requestType={canonicalCode}
        iban={watch("iban")}
        ibanFileId={watch("iban_file_id")}
        saveIbanToVault={watch("save_iban_to_vault")}
        vaultBankIban={currentContext?.vault.bankIban}
        graduationCertificateFileId={watch("graduation_certificate_file_id")}
        stipendReason={watch("stipend_reason")}
        college={watch("college")}
        major={watch("major")}
        lastStipendReceived={watch("last_stipend_received")}
        requestReason={watch("request_reason")}
        petitionText={watch("petition_text")}
        studentNameForDraft={
          currentContext?.profile?.nameAr ||
          currentContext?.profile?.nameEn ||
          currentProfile?.arabicName ||
          currentProfile?.englishName ||
          currentProfile?.full_name ||
          ""
        }
        universityIdForDraft={
          currentContext?.profile?.universityId ||
          currentProfile?.universityId ||
          currentProfile?.university_id ||
          ""
        }
        aidReason={watch("aid_reason")}
        onIbanChange={(val) => setValue("iban", val)}
        onIbanFileIdChange={(val) => setValue("iban_file_id", val)}
        onSaveIbanToVaultChange={(val) => setValue("save_iban_to_vault", val)}
        onGraduationCertificateFileIdChange={(val) =>
          setValue("graduation_certificate_file_id", val)
        }
        onStipendReasonChange={(val) => setValue("stipend_reason", val)}
        onCollegeChange={(val) => setValue("college", val)}
        onMajorChange={(val) => setValue("major", val)}
        onLastStipendReceivedChange={(val) => setValue("last_stipend_received", val)}
        onRequestReasonChange={(val) => setValue("request_reason", val)}
        onPetitionTextChange={(val) => setValue("petition_text", val)}
        onAidReasonChange={(val) => setValue("aid_reason", val)}
        idPrefix="new"
      />

      <RequestImmigrationFields
        requestType={canonicalCode}
        currentExpiryDate={watch("current_expiry_date")}
        studentResidencyExpiry={studentResidencyExpiry}
        exitDate={watch("exit_date")}
        returnDate={watch("return_date")}
        visaValidityType={watchedVisaValidityType}
        returnToKsaBefore={watchedReturnToKsaBefore}
        durationDays={watchedDurationDays}
        iqomahExpiryDate={iqomahExpiryDate}
        daysRemainingInIqomah={daysRemainingInIqomah}
        visaValidityExceeded={visaValidityExceeded}
        pledgeAccepted={watch("pledge_accepted")}
        educationalVisaFileIds={watch("educational_visa_file_ids")}
        onCurrentExpiryDateChange={(val) => setValue("current_expiry_date", val)}
        onExitDateChange={(val) => setValue("exit_date", val)}
        onReturnDateChange={(val) => setValue("return_date", val)}
        onVisaValidityTypeChange={(val) => setValue("visa_validity_type", val)}
        onReturnToKsaBeforeChange={(val) =>
          setValue("return_to_ksa_before", val, { shouldValidate: true })
        }
        onDurationDaysChange={(val) => setValue("duration_days", val)}
        onPledgeAcceptedChange={(val) => setValue("pledge_accepted", val)}
        onEducationalVisaFileIdsChange={(val) => setValue("educational_visa_file_ids", val)}
        idPrefix="new"
      />

      <RequestAcademicFields
        requestType={canonicalCode}
        semester={watch("semester")}
        reason={watch("reason")}
        targetUniversity={watch("target_university")}
        targetUniversityOther={watch("target_university_other")}
        currentMajor={watch("current_major")}
        targetMajor={watch("target_major")}
        hasAssignedProgram={Boolean(currentContext?.profile?.program)}
        programs={currentContext?.programs ?? []}
        onSemesterChange={(val) => setValue("semester", val)}
        onReasonChange={(val) => setValue("reason", val)}
        onTargetUniversityChange={(val) => setValue("target_university", val)}
        onTargetUniversityOtherChange={(val) => setValue("target_university_other", val)}
        onCurrentMajorChange={(val) => setValue("current_major", val)}
        onTargetMajorChange={(val) => setValue("target_major", val)}
        idPrefix="new"
      />

      <RequestCarPurchaseFields
        requestType={canonicalCode}
        hasInternationalLicense={watch("has_international_license")}
        internationalLicenseFileId={watch("international_license_file_id")}
        onHasInternationalLicenseChange={(val) => setValue("has_international_license", val)}
        onInternationalLicenseFileIdChange={(val) =>
          setValue("international_license_file_id", val)
        }
        idPrefix="new"
      />

      <RequestPassportFields
        requestType={canonicalCode}
        passportNumberField={register("new_passport_number", {
          required: canonicalCode === "PASSPORT",
        })}
        issuingOfficeField={register("issuing_office", {
          required: canonicalCode === "PASSPORT",
        })}
        dateOfIssue={watch("date_of_issue")}
        dateOfExpiry={watch("date_of_expiry")}
        passportFile={watchedPassportFile}
        onDateOfIssueChange={(d) => setValue("date_of_issue", d, { shouldValidate: true })}
        onDateOfExpiryChange={(d) => setValue("date_of_expiry", d, { shouldValidate: true })}
        onPassportFileChange={(id) => setValue("passport_file", id)}
        fileRequired
      />

      <RequestLetterFields
        requestType={canonicalCode}
        addressedTo={watchedAddressedTo}
        addressedToOther={watchedAddressedToOther}
        letterLanguage={watchedLetterLanguage}
        deliveryMethod={watchedDeliveryMethod}
        purpose={watch("purpose")}
        onAddressedToChange={(val) => setValue("addressed_to", val, { shouldValidate: true })}
        onAddressedToOtherChange={(val) =>
          setValue("addressed_to_other", val, { shouldValidate: true })
        }
        onLetterLanguageChange={(val) => setValue("letter_language", val, { shouldValidate: true })}
        onDeliveryMethodChange={(val) => setValue("delivery_method", val, { shouldValidate: true })}
        onPurposeChange={(val) => setValue("purpose", val)}
        idPrefix="new"
      />

      {/* Notes input */}
      <div className="space-y-1.5">
        <Label>{t("doc_notes_optional")}</Label>
        <Textarea rows={2} placeholder={t("notes")} {...register("notes")} />
      </div>

      {/* General Attachment Form (for OTHER / custom services) */}
      <RequestAttachmentsFields
        requestType={canonicalCode}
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
          disabled={isSubmitDisabled}
          data-testid="document-submit"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{t("submit")}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
