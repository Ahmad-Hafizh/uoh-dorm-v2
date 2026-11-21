import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useI18n } from "@/context/I18nContext";
import { EditDocumentRequestProps, EditFormDataValues } from "./editDocumentRequest";

export function useEditDocumentRequest({
  open,
  onOpenChange,
  document: doc,
  studentProfile,
  systemSettings,
  onSuccess,
}: EditDocumentRequestProps) {
  const { t, lang } = useI18n();
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<EditFormDataValues>({
    defaultValues: {
      notes: "",
      attachment_file_ids: [],
      destination: "",
      trip_type: "round_trip",
      departure_date: "",
      return_date: "",
      new_passport_number: "",
      date_of_issue: "",
      date_of_expiry: "",
      issuing_office: "",
      passport_file: null,
      visa_validity_type: "return_before",
      return_to_ksa_before: "",
      duration_days: "",
      addressed_to: "Bank",
      addressed_to_other: "",
      letter_language: "ar",
      delivery_method: "softcopy",
    },
  });
  // Populate form with existing document data when opened
  useEffect(() => {
    if (doc && open) {
      const dyn = doc.dynamic_data || {};
      reset({
        notes: doc.notes || "",
        attachment_file_ids: doc.attachment_file_ids || [],
        destination: dyn.destination || "",
        trip_type: dyn.trip_type === "one_way" ? "one_way" : "round_trip",
        departure_date: dyn.departure_date || "",
        return_date: dyn.return_date || "",
        new_passport_number: dyn.new_passport_number || "",
        date_of_issue: dyn.date_of_issue || "",
        date_of_expiry: dyn.date_of_expiry || "",
        issuing_office: dyn.issuing_office || "",
        passport_file: dyn.passport_file || dyn.passport_file_id || null,
        visa_validity_type:
          dyn.visa_validity_type === "duration_days" ? "duration_days" : "return_before",
        return_to_ksa_before: dyn.return_to_ksa_before || "",
        duration_days: dyn.duration_days != null ? String(dyn.duration_days) : "",
        addressed_to: dyn.addressed_to || "Bank",
        addressed_to_other: dyn.addressed_to_other || "",
        letter_language: dyn.letter_language || "ar",
        delivery_method: dyn.delivery_method || "softcopy",
      });
    }
  }, [doc, open, reset]);

  return {
    open,
    onOpenChange,
    doc,
    studentProfile,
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
