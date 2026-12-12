import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useI18n } from "@/context/I18nContext";
import { createEmptyNewRequestDefaults } from "./newDocumentRequest";
import { EditDocumentRequestProps, EditFormDataValues } from "./editDocumentRequest";
import { useDocumentsHubContext } from "./documentsHubContext";

export function useEditDocumentRequest({
  open,
  onOpenChange,
  document: doc,
  studentProfile,
  documentsContext: propContext,
  systemSettings,
  onSuccess,
}: EditDocumentRequestProps) {
  const { t, lang } = useI18n();
  const hubCtx = useDocumentsHubContext();
  const documentsContext = propContext ?? hubCtx?.documentsContext ?? null;
  const [saving, setSaving] = useState(false);

  const emptyDefaults = createEmptyNewRequestDefaults("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<EditFormDataValues>({
    defaultValues: emptyDefaults,
  });

  // Populate form with existing document data when opened
  useEffect(() => {
    if (doc && open) {
      const dyn = doc.dynamic_data || {};
      const base = createEmptyNewRequestDefaults(doc.request_type);
      reset({
        ...base,
        notes: doc.notes || "",
        attachment_file_ids: doc.attachment_file_ids || [],
        // Ticket
        destination_country: dyn.destination_country || "",
        destination_airport_code: dyn.destination_airport_code || "",
        itinerary: dyn.itinerary || "",
        destination: dyn.destination || "",
        trip_type: dyn.trip_type === "one_way" ? "one_way" : "round_trip",
        departure_date: dyn.departure_date || "",
        return_date: dyn.return_date || "",
        // Ticket reimbursement
        travel_date: dyn.travel_date || "",
        paid_amount: dyn.paid_amount != null ? String(dyn.paid_amount) : "",
        paid_currency: dyn.paid_currency || "USD",
        sar_amount: dyn.sar_amount != null ? String(dyn.sar_amount) : "",
        ticket_file_id: dyn.ticket_file_id || null,
        // IBAN
        iban: dyn.iban || "",
        iban_file_id: dyn.iban_file_id || null,
        save_iban_to_vault: dyn.save_iban_to_vault !== false,
        // Financial
        graduation_certificate_file_id: dyn.graduation_certificate_file_id || null,
        stipend_reason:
          dyn.stipend_reason === "BACKPAY_MULTI_MONTH"
            ? "BACKPAY_MULTI_MONTH"
            : "NEW_STUDENT_MONTHLY",
        college: typeof dyn.college === "string" ? dyn.college : "",
        major:
          typeof dyn.major === "string" && dyn.major.trim()
            ? dyn.major
            : documentsContext?.profile?.program
              ? lang === "ar"
                ? documentsContext.profile.program.nameAr ||
                  documentsContext.profile.program.nameEn
                : documentsContext.profile.program.nameEn
              : "",
        last_stipend_received:
          typeof dyn.last_stipend_received === "string" ? dyn.last_stipend_received : "",
        request_reason: typeof dyn.request_reason === "string" ? dyn.request_reason : "",
        petition_text: typeof dyn.petition_text === "string" ? dyn.petition_text : "",
        aid_reason: dyn.aid_reason || "",
        // Immigration
        current_expiry_date: dyn.current_expiry_date || "",
        exit_date: dyn.exit_date || "",
        visa_validity_type:
          dyn.visa_validity_type === "duration_days" ? "duration_days" : "return_before",
        return_to_ksa_before: dyn.return_to_ksa_before || "",
        duration_days: dyn.duration_days != null ? String(dyn.duration_days) : "",
        pledge_accepted: Boolean(dyn.pledge_accepted),
        educational_visa_file_ids: Array.isArray(dyn.educational_visa_file_ids)
          ? dyn.educational_visa_file_ids
          : [],
        // Academic
        semester:
          dyn.semester === "SECOND" || dyn.semester === "BOTH" ? dyn.semester : "FIRST",
        reason: dyn.reason || "",
        target_university: dyn.target_university || "",
        target_university_other: dyn.target_university_other || "",
        current_major: dyn.current_major || "",
        target_major: dyn.target_major || "",
        // Car purchase
        has_international_license: Boolean(dyn.has_international_license),
        international_license_file_id: dyn.international_license_file_id || null,
        // Passport
        new_passport_number: dyn.new_passport_number || "",
        date_of_issue: dyn.date_of_issue || "",
        date_of_expiry: dyn.date_of_expiry || "",
        issuing_office: dyn.issuing_office || "",
        passport_file: dyn.passport_file || dyn.passport_file_id || null,
        // Letter
        addressed_to: dyn.addressed_to || "Bank",
        addressed_to_other: dyn.addressed_to_other || "",
        letter_language:
          dyn.letter_language === "en" || dyn.letter_language === "both"
            ? dyn.letter_language
            : "ar",
        delivery_method: dyn.delivery_method === "hardcopy" ? "hardcopy" : "softcopy",
        purpose: dyn.purpose || "",
      });
    }
  }, [doc, open, reset]);

  return {
    open,
    onOpenChange,
    doc,
    studentProfile,
    documentsContext,
    systemSettings,
    onSuccess,
    t,
    lang,
    saving,
    setSaving,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    errors,
  };
}

export type EditDocumentRequestState = ReturnType<typeof useEditDocumentRequest>;
