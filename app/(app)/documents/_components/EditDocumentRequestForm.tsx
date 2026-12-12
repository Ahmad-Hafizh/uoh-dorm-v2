"use client";

import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditFormDataValues } from "../_lib/editDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";
import { RequestPassportFields } from "./RequestPassportFields";
import { RequestTicketFields } from "./RequestTicketFields";
import { RequestTicketReimbursementFields } from "./RequestTicketReimbursementFields";
import { RequestFinancialFields } from "./RequestFinancialFields";
import { RequestImmigrationFields } from "./RequestImmigrationFields";
import { RequestAcademicFields } from "./RequestAcademicFields";
import { RequestCarPurchaseFields } from "./RequestCarPurchaseFields";
import { RequestLetterFields } from "./RequestLetterFields";
import { RequestAttachmentsFields } from "./RequestAttachmentsFields";

export function EditDocumentRequestForm({
  state,
  canonicalCode,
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
}: {
  state: EditDocumentRequestState;
  canonicalCode: string;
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
  watchedLetterLanguage: "ar" | "en" | "both";
  watchedDeliveryMethod: "softcopy" | "hardcopy";
  watchedAttachments: string[];
  doc: DocumentRequestItem;
}) {
  const { handleSubmit, t, register, watch, setValue, onOpenChange, saving, documentsContext } =
    state;

  const isSubmitDisabled =
    saving ||
    visaValidityExceeded ||
    (canonicalCode === "FINAL_EXIT_VISA" && !watch("pledge_accepted")) ||
    (canonicalCode === "LETTER_OF_ENROLLMENT" &&
      (!watchedAddressedTo ||
        (watchedAddressedTo === "Other" && !watchedAddressedToOther?.trim()) ||
        !watchedLetterLanguage ||
        !watchedDeliveryMethod));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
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
        idPrefix="edit"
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
        vaultBankIban={documentsContext?.vault.bankIban}
        onTravelDateChange={(val) => setValue("travel_date", val)}
        onPaidAmountChange={(val) => setValue("paid_amount", val)}
        onPaidCurrencyChange={(val) => setValue("paid_currency", val)}
        onSarAmountChange={(val) => setValue("sar_amount", val)}
        onTicketFileIdChange={(val) => setValue("ticket_file_id", val)}
        onIbanChange={(val) => setValue("iban", val)}
        onIbanFileIdChange={(val) => setValue("iban_file_id", val)}
        onSaveIbanToVaultChange={(val) => setValue("save_iban_to_vault", val)}
        idPrefix="edit"
      />

      <RequestFinancialFields
        requestType={canonicalCode}
        iban={watch("iban")}
        ibanFileId={watch("iban_file_id")}
        saveIbanToVault={watch("save_iban_to_vault")}
        vaultBankIban={documentsContext?.vault.bankIban}
        graduationCertificateFileId={watch("graduation_certificate_file_id")}
        stipendReason={watch("stipend_reason")}
        college={watch("college")}
        major={watch("major")}
        lastStipendReceived={watch("last_stipend_received")}
        requestReason={watch("request_reason")}
        petitionText={watch("petition_text")}
        studentNameForDraft={
          documentsContext?.profile?.nameAr ||
          documentsContext?.profile?.nameEn ||
          state.studentProfile?.arabicName ||
          state.studentProfile?.englishName ||
          state.studentProfile?.full_name ||
          ""
        }
        universityIdForDraft={
          documentsContext?.profile?.universityId ||
          state.studentProfile?.universityId ||
          state.studentProfile?.university_id ||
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
        idPrefix="edit"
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
        onVisaValidityTypeChange={(v) => setValue("visa_validity_type", v)}
        onReturnToKsaBeforeChange={(d) =>
          setValue("return_to_ksa_before", d, { shouldValidate: true })
        }
        onDurationDaysChange={(v) => setValue("duration_days", v)}
        onPledgeAcceptedChange={(v) => setValue("pledge_accepted", v)}
        onEducationalVisaFileIdsChange={(v) => setValue("educational_visa_file_ids", v)}
        idPrefix="edit"
        testIdPrefix="edit-"
      />

      <RequestAcademicFields
        requestType={canonicalCode}
        semester={watch("semester")}
        reason={watch("reason")}
        targetUniversity={watch("target_university")}
        targetUniversityOther={watch("target_university_other")}
        currentMajor={watch("current_major")}
        targetMajor={watch("target_major")}
        hasAssignedProgram={Boolean(documentsContext?.profile?.program)}
        programs={documentsContext?.programs ?? []}
        onSemesterChange={(val) => setValue("semester", val)}
        onReasonChange={(val) => setValue("reason", val)}
        onTargetUniversityChange={(val) => setValue("target_university", val)}
        onTargetUniversityOtherChange={(val) => setValue("target_university_other", val)}
        onCurrentMajorChange={(val) => setValue("current_major", val)}
        onTargetMajorChange={(val) => setValue("target_major", val)}
        idPrefix="edit"
      />

      <RequestCarPurchaseFields
        requestType={canonicalCode}
        hasInternationalLicense={watch("has_international_license")}
        internationalLicenseFileId={watch("international_license_file_id")}
        onHasInternationalLicenseChange={(val) => setValue("has_international_license", val)}
        onInternationalLicenseFileIdChange={(val) =>
          setValue("international_license_file_id", val)
        }
        idPrefix="edit"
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
        fileRequired={false}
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
        idPrefix="edit"
        testIdPrefix="edit-"
      />

      {/* Notes */}
      <div className="space-y-1.5">
        <Label>{t("doc_notes_optional")}</Label>
        <Textarea rows={2} placeholder={t("notes")} {...register("notes")} />
      </div>

      {/* Attachments for OTHER / custom types */}
      <RequestAttachmentsFields
        requestType={canonicalCode}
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
          disabled={isSubmitDisabled}
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{saving ? t("updating") : t("save_changes")}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
