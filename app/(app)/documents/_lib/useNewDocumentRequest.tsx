import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import { api, formatApiError } from "@/lib/api";
import { parseISODate } from "@/components/ui/date-picker";
import {
  ALL_TYPES,
  FormDataValues,
  DocumentRequestItem,
  StudentProfileData,
  NewDocumentRequestProps,
} from "./newDocumentRequest";
import type { DynamicData } from "./types";

export function useNewDocumentRequest({
  open,
  onOpenChange,
  rows: initialRows,
  studentProfile: initialProfile,
  systemSettings: initialSettings,
  onSuccess,
  trigger,
}: NewDocumentRequestProps) {
  const { t, lang } = useI18n();
  const [saving, setSaving] = useState(false);
  const [internalRows, setInternalRows] = useState<DocumentRequestItem[]>([]);
  const [internalProfile, setInternalProfile] = useState<StudentProfileData | null>(null);
  const [internalSettings, setInternalSettings] = useState<{ is_ticket_window_open: boolean }>({
    is_ticket_window_open: false,
  });
  // Effective state: props take precedence, fallback to internally fetched data
  const currentRows = initialRows ?? internalRows;
  const currentProfile = initialProfile ?? internalProfile;
  const currentSettings = initialSettings ?? internalSettings;
  // Fetch missing data if not provided via props
  useEffect(() => {
    if (open) {
      if (!initialRows) {
        api
          .get("/documents")
          .then((res) => setInternalRows(res.data))
          .catch(() => {});
      }
      if (!initialProfile) {
        api
          .get("/students/me")
          .then((res) => setInternalProfile(res.data))
          .catch(() => {});
      }
      if (!initialSettings) {
        api
          .get("/settings/system")
          .then((res) => setInternalSettings(res.data))
          .catch(() => {});
      }
    }
  }, [open, initialRows, initialProfile, initialSettings]);
  // React Hook Form
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormDataValues>({
    defaultValues: {
      request_type: "iqomah_renewal",
      notes: "",
      attachment_file_ids: [],
      origin: "Hail (HAS)",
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
  const watchedRequestType = watch("request_type");
  const watchedDestination = watch("destination");
  const watchedTripType = watch("trip_type");
  const watchedDepartureDate = watch("departure_date");
  const watchedReturnDate = watch("return_date");
  const watchedAttachments = watch("attachment_file_ids");
  const watchedPassportFile = watch("passport_file");
  const watchedVisaValidityType = watch("visa_validity_type");
  const watchedReturnToKsaBefore = watch("return_to_ksa_before");
  const watchedDurationDays = watch("duration_days");
  const watchedAddressedTo = watch("addressed_to");
  const watchedAddressedToOther = watch("addressed_to_other");
  const watchedLetterLanguage = watch("letter_language");
  const watchedDeliveryMethod = watch("delivery_method");
  // Determine student residency type
  const studentResidencyType = useMemo(() => {
    const raw =
      currentProfile?.residency_type ||
      currentProfile?.residencyType ||
      (currentProfile?.residency_number?.startsWith("3") ||
      currentProfile?.residency_number?.startsWith("4")
        ? "STUDENT_VISA"
        : "IQOMAH");
    return raw === "STUDENT_VISA" ? "STUDENT_VISA" : "IQOMAH";
  }, [currentProfile]);
  const studentResidencyExpiry = useMemo(() => {
    return currentProfile?.residency_expiry || currentProfile?.residencyExpiry || "—";
  }, [currentProfile]);
  // Iqomah expiry date and validity calculations
  const iqomahExpiryDate = useMemo(() => {
    const raw = currentProfile?.residency_expiry || currentProfile?.residencyExpiry;
    if (!raw || raw === "—") return null;
    return raw;
  }, [currentProfile]);
  const daysRemainingInIqomah = useMemo(() => {
    if (!iqomahExpiryDate) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expDate = parseISODate(iqomahExpiryDate);
    if (!expDate) return null;
    return Math.max(0, Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [iqomahExpiryDate]);
  // Check if visa validity exceeds Iqomah expiry
  const visaValidityExceeded = useMemo(() => {
    if (watchedRequestType !== "exit_reentry_visa" || !iqomahExpiryDate) {
      return false;
    }

    if (watchedVisaValidityType === "return_before") {
      if (!watchedReturnToKsaBefore) return false;
      return watchedReturnToKsaBefore > iqomahExpiryDate;
    }

    if (watchedVisaValidityType === "duration_days") {
      if (!watchedDurationDays) return false;
      const days = Number(watchedDurationDays);
      if (isNaN(days) || days <= 0) return false;
      if (daysRemainingInIqomah !== null) {
        return days > daysRemainingInIqomah;
      }
    }

    return false;
  }, [
    watchedRequestType,
    iqomahExpiryDate,
    watchedVisaValidityType,
    watchedReturnToKsaBefore,
    watchedDurationDays,
    daysRemainingInIqomah,
  ]);
  // Available document types based on student residency:
  // Exit/Re-entry Visa ONLY available if student residency is IQOMAH
  const availableDocumentTypes = useMemo(() => {
    if (studentResidencyType !== "IQOMAH") {
      return ALL_TYPES.filter((type) => type !== "exit_reentry_visa");
    }
    return ALL_TYPES;
  }, [studentResidencyType]);
  // Synchronous client-side duplicate check:
  // Check if student currently has a request of the selected type with status pending or in_progress
  const activeDuplicateRequest = useMemo(() => {
    if (!currentRows || currentRows.length === 0) return null;
    return currentRows.find(
      (doc) =>
        doc.request_type === watchedRequestType &&
        ["pending", "in_progress"].includes((doc.status || "").toLowerCase()),
    );
  }, [currentRows, watchedRequestType]);
  const hasActiveRequest = Boolean(activeDuplicateRequest);
  // Localized document type name
  const selectedDocTypeName = useMemo(() => {
    if (watchedRequestType === "iqomah_renewal" && studentResidencyType === "STUDENT_VISA") {
      return lang === "ar" ? "تجديد تأشيرة الطالب" : "Student Visa Renewal";
    }
    return t(watchedRequestType);
  }, [watchedRequestType, studentResidencyType, lang, t]);
  const onSubmit = async (values: FormDataValues) => {
    // 0. Client-side duplicate check guard
    if (hasActiveRequest) {
      toast.error(t("active_request_exists"));
      return;
    }

    setSaving(true);
    try {
      // 1. Validation for return_ticket
      if (values.request_type === "return_ticket") {
        if (!currentSettings.is_ticket_window_open) {
          toast.error(t("ticket_window_closed"));
          setSaving(false);
          return;
        }
        if (!values.destination) {
          toast.error(t("select_destination"));
          setSaving(false);
          return;
        }
        if (!values.departure_date) {
          toast.error(t("departure_date"));
          setSaving(false);
          return;
        }
        if (values.trip_type === "round_trip" && !values.return_date) {
          toast.error(t("return_date"));
          setSaving(false);
          return;
        }
      }

      // 2. Validation for update_passport
      if (values.request_type === "update_passport") {
        if (!values.new_passport_number) {
          toast.error(t("new_passport_number"));
          setSaving(false);
          return;
        }
        if (!values.date_of_issue) {
          toast.error(t("date_of_issue"));
          setSaving(false);
          return;
        }
        if (!values.date_of_expiry) {
          toast.error(t("date_of_expiry"));
          setSaving(false);
          return;
        }
        if (!values.issuing_office) {
          toast.error(t("issuing_office"));
          setSaving(false);
          return;
        }
        if (!values.passport_file) {
          toast.error(t("new_passport_file"));
          setSaving(false);
          return;
        }
      }

      // 3. Validation for exit_reentry_visa
      if (values.request_type === "exit_reentry_visa") {
        if (studentResidencyType !== "IQOMAH") {
          toast.error(
            lang === "ar"
              ? "تأشيرة خروج وعودة متاحة فقط للطلاب حاملي الإقامة."
              : "Exit/Re-entry Visa is only available for students holding an Iqomah.",
          );
          setSaving(false);
          return;
        }
        if (values.visa_validity_type === "return_before" && !values.return_to_ksa_before) {
          toast.error(t("return_to_ksa_before"));
          setSaving(false);
          return;
        }
        if (values.visa_validity_type === "duration_days" && !values.duration_days) {
          toast.error(t("duration_in_days"));
          setSaving(false);
          return;
        }
        if (visaValidityExceeded) {
          toast.error(t("visa_validity_exceeded_desc"));
          setSaving(false);
          return;
        }
      }

      // 4. Validation for letter_of_enrollment
      if (values.request_type === "letter_of_enrollment") {
        if (!values.addressed_to) {
          toast.error(t("addressed_to"));
          setSaving(false);
          return;
        }
        if (values.addressed_to === "Other" && !values.addressed_to_other?.trim()) {
          toast.error(t("specify_institution"));
          setSaving(false);
          return;
        }
        if (!values.letter_language) {
          toast.error(t("letter_language"));
          setSaving(false);
          return;
        }
        if (!values.delivery_method) {
          toast.error(t("delivery_method"));
          setSaving(false);
          return;
        }
      }

      let dynamicDataPayload: DynamicData | null = null;
      let attachmentsPayload: string[] = values.attachment_file_ids;

      if (values.request_type === "return_ticket") {
        dynamicDataPayload = {
          origin: "Hail (HAS)",
          destination: values.destination,
          trip_type: values.trip_type,
          departure_date: values.departure_date,
          return_date: values.trip_type === "round_trip" ? values.return_date : null,
        };
        attachmentsPayload = [];
      } else if (values.request_type === "update_passport") {
        dynamicDataPayload = {
          new_passport_number: values.new_passport_number,
          date_of_issue: values.date_of_issue,
          date_of_expiry: values.date_of_expiry,
          issuing_office: values.issuing_office,
          passport_file: values.passport_file,
          passport_file_id: values.passport_file,
        };
        attachmentsPayload = values.passport_file ? [values.passport_file] : [];
      } else if (values.request_type === "exit_reentry_visa") {
        dynamicDataPayload = {
          visa_validity_type: values.visa_validity_type,
          return_to_ksa_before:
            values.visa_validity_type === "return_before" ? values.return_to_ksa_before : null,
          duration_days:
            values.visa_validity_type === "duration_days" ? Number(values.duration_days) : null,
          resident_id_expiry: studentResidencyExpiry,
        };
      } else if (values.request_type === "letter_of_enrollment") {
        dynamicDataPayload = {
          addressed_to: values.addressed_to,
          addressed_to_other:
            values.addressed_to === "Other" ? values.addressed_to_other.trim() : null,
          letter_language: values.letter_language,
          delivery_method: values.delivery_method,
        };
        attachmentsPayload = [];
      } else if (values.request_type === "iqomah_renewal") {
        dynamicDataPayload = null;
        attachmentsPayload = [];
      }

      const payload = {
        request_type: values.request_type,
        notes: values.notes,
        attachment_file_ids: attachmentsPayload,
        dynamic_data: dynamicDataPayload,
      };

      await api.post("/documents", payload);
      toast.success(lang === "ar" ? "تم إرسال الطلب بنجاح" : "Request submitted successfully");
      onOpenChange(false);
      reset({
        request_type: "iqomah_renewal",
        notes: "",
        attachment_file_ids: [],
        origin: "Hail (HAS)",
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
      });
      onSuccess?.();
    } catch (e) {
      const errMsg = axios.isAxiosError(e)
        ? e.response?.data?.message || e.response?.data?.detail
        : undefined;
      toast.error(formatApiError(errMsg));
    } finally {
      setSaving(false);
    }
  };

  return {
    open,
    onOpenChange,
    initialRows,
    initialProfile,
    initialSettings,
    onSuccess,
    trigger,
    t,
    lang,
    saving,
    setSaving,
    internalRows,
    setInternalRows,
    internalProfile,
    setInternalProfile,
    internalSettings,
    setInternalSettings,
    currentRows,
    currentProfile,
    currentSettings,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    errors,
    watchedRequestType,
    watchedDestination,
    watchedTripType,
    watchedDepartureDate,
    watchedReturnDate,
    watchedAttachments,
    watchedPassportFile,
    watchedVisaValidityType,
    watchedReturnToKsaBefore,
    watchedDurationDays,
    watchedAddressedTo,
    watchedAddressedToOther,
    watchedLetterLanguage,
    watchedDeliveryMethod,
    studentResidencyType,
    studentResidencyExpiry,
    iqomahExpiryDate,
    daysRemainingInIqomah,
    visaValidityExceeded,
    availableDocumentTypes,
    activeDuplicateRequest,
    hasActiveRequest,
    selectedDocTypeName,
    onSubmit,
  };
}

export type NewDocumentRequestState = ReturnType<typeof useNewDocumentRequest>;
