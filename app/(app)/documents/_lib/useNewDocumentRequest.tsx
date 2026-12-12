import { useState, useEffect, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import { api, formatApiError } from "@/lib/api";
import { parseISODate } from "@/components/ui/date-picker";
import {
  buildDefaultStipendPetitionAr,
  getServiceMeta,
  type ServiceCategory,
  toCatalogServiceCode,
} from "@/lib/documents/service-registry";
import {
  createEmptyNewRequestDefaults,
  FormDataValues,
  DocumentRequestItem,
  StudentProfileData,
  NewDocumentRequestProps,
} from "./newDocumentRequest";
import type { DocumentTypeItem, DocumentsContextData } from "./types";
import { useDocumentsHubContext } from "./documentsHubContext";
import {
  buildAndValidateServicePayload,
  buildCatalogServices,
  getServiceSoftBlockReason,
  resolveEffectiveResidencyType,
} from "./requestHelpers";

export function useNewDocumentRequest({
  open,
  onOpenChange,
  rows: initialRows,
  studentProfile: initialProfile,
  systemSettings: initialSettings,
  documentTypes: propDocumentTypes,
  documentsContext: propDocumentsContext,
  preselectedServiceCode: propPreselectedCode,
  preselectedPrefill: propPreselectedPrefill,
  onReloadContext,
  onSuccess,
  trigger,
}: NewDocumentRequestProps) {
  const { t, lang } = useI18n();
  const hubCtx = useDocumentsHubContext();

  const [saving, setSaving] = useState(false);
  const [internalRows, setInternalRows] = useState<DocumentRequestItem[]>([]);
  const [internalProfile, setInternalProfile] = useState<StudentProfileData | null>(null);
  const [internalSettings, setInternalSettings] = useState<{ is_ticket_window_open: boolean }>({
    is_ticket_window_open: false,
  });
  const [internalDocTypes, setInternalDocTypes] = useState<DocumentTypeItem[]>([]);
  const [internalContext, setInternalContext] = useState<DocumentsContextData | null>(null);

  // Hub Picker UI state
  const [step, setStep] = useState<"PICKER" | "FORM">("PICKER");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | ServiceCategory>("ALL");
  const [serviceSearch, setServiceSearch] = useState("");
  const [postTicketSuccess, setPostTicketSuccess] = useState<{
    exit_date: string;
    return_date: string;
  } | null>(null);

  const currentRows = initialRows ?? internalRows;
  const currentProfile = initialProfile ?? internalProfile;
  const currentSettings = initialSettings ?? internalSettings;
  const currentDocTypes =
    propDocumentTypes ?? (hubCtx?.documentTypes?.length ? hubCtx.documentTypes : internalDocTypes);
  const currentContext = propDocumentsContext ?? hubCtx?.documentsContext ?? internalContext;
  const effectivePreselectedCode = propPreselectedCode ?? hubCtx?.preselectedServiceCode ?? null;
  const effectivePreselectedPrefill = propPreselectedPrefill ?? hubCtx?.preselectedPrefill ?? null;

  const reloadContext = useCallback(async () => {
    if (onReloadContext) {
      await onReloadContext();
      return;
    }
    if (hubCtx?.reloadContext) {
      await hubCtx.reloadContext();
      return;
    }
    try {
      const [ctxRes, profRes] = await Promise.all([
        api.get<DocumentsContextData>("/documents/context"),
        api.get<StudentProfileData>("/students/me"),
      ]);
      setInternalContext(ctxRes.data);
      setInternalProfile(profRes.data);
    } catch {
      // Silent catch
    }
  }, [onReloadContext, hubCtx]);

  // Fetch missing data if not provided via props or hub context
  useEffect(() => {
    if (!open) return;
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
    if (!propDocumentTypes && !hubCtx?.documentTypes?.length) {
      api
        .get<DocumentTypeItem[]>("/document-types")
        .then((res) => {
          if (Array.isArray(res.data)) setInternalDocTypes(res.data);
        })
        .catch(() => {});
    }
    if (!propDocumentsContext && !hubCtx?.documentsContext) {
      api
        .get<DocumentsContextData>("/documents/context")
        .then((res) => setInternalContext(res.data))
        .catch(() => {});
    }
  }, [
    open,
    initialRows,
    initialProfile,
    initialSettings,
    propDocumentTypes,
    propDocumentsContext,
    hubCtx?.documentTypes?.length,
    hubCtx?.documentsContext,
  ]);

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormDataValues>({
    defaultValues: createEmptyNewRequestDefaults(""),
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

  const canonicalCode = useMemo(
    () => (watchedRequestType ? toCatalogServiceCode(watchedRequestType) : ""),
    [watchedRequestType],
  );

  // Merge DB documentTypes with service registry metadata
  const catalogServices = useMemo(
    () => buildCatalogServices(currentDocTypes),
    [currentDocTypes],
  );

  const selectedService = useMemo(
    () => catalogServices.find((s) => s.code === canonicalCode) ?? null,
    [catalogServices, canonicalCode],
  );

  const selectedServiceMeta = useMemo(
    () => selectedService?.meta ?? (canonicalCode ? getServiceMeta(canonicalCode) : undefined),
    [selectedService, canonicalCode],
  );

  const residencyType = useMemo(
    () => resolveEffectiveResidencyType(currentContext, currentProfile),
    [currentContext, currentProfile],
  );

  const studentResidencyExpiry = useMemo(() => {
    return (
      currentContext?.residencyExpiresAt ||
      currentProfile?.residency_expiry ||
      currentProfile?.residencyExpiry ||
      "—"
    );
  }, [currentContext, currentProfile]);

  const iqomahExpiryDate = useMemo(() => {
    const raw =
      currentContext?.residencyExpiresAt ||
      currentProfile?.residency_expiry ||
      currentProfile?.residencyExpiry;
    if (!raw || raw === "—") return null;
    return raw;
  }, [currentContext, currentProfile]);

  const daysRemainingInIqomah = useMemo(() => {
    if (!iqomahExpiryDate) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expDate = parseISODate(iqomahExpiryDate);
    if (!expDate) return null;
    return Math.max(0, Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [iqomahExpiryDate]);

  const visaValidityExceeded = useMemo(() => {
    if (canonicalCode !== "EXIT_REENTRY_VISA" || !iqomahExpiryDate) {
      return false;
    }

    if (watchedVisaValidityType === "return_before") {
      if (!watchedReturnToKsaBefore) return false;
      return watchedReturnToKsaBefore > iqomahExpiryDate;
    }

    if (watchedVisaValidityType === "duration_days") {
      if (!watchedDurationDays) return false;
      const days = Number(watchedDurationDays);
      if (Number.isNaN(days) || days <= 0) return false;
      if (daysRemainingInIqomah !== null) {
        return days > daysRemainingInIqomah;
      }
    }

    return false;
  }, [
    canonicalCode,
    iqomahExpiryDate,
    watchedVisaValidityType,
    watchedReturnToKsaBefore,
    watchedDurationDays,
    daysRemainingInIqomah,
  ]);

  const activeRequestCodes = useMemo(() => {
    const set = new Set<string>();
    for (const doc of currentRows || []) {
      const st = (doc.status || "").toLowerCase();
      if (st === "pending" || st === "in_progress" || st === "approved") {
        set.add(toCatalogServiceCode(doc.documentType?.code || doc.request_type));
      }
    }
    return set;
  }, [currentRows]);

  const hasActiveRequest = useMemo(
    () => Boolean(canonicalCode && activeRequestCodes.has(canonicalCode)),
    [canonicalCode, activeRequestCodes],
  );

  const softBlockReason = useMemo(() => {
    if (!selectedService) return null;
    return getServiceSoftBlockReason(selectedService, residencyType, hasActiveRequest);
  }, [selectedService, residencyType, hasActiveRequest]);

  const hasPassportVaultFile = Boolean(
    currentContext?.vault.passport?.fileId || currentProfile?.passport_file_id,
  );
  const hasResidencyVaultFile = Boolean(
    currentContext?.vault.residency?.fileId ||
      currentProfile?.residency_file_id ||
      currentProfile?.iqomah_file_id,
  );
  const missingIdentityVaultDocs = Boolean(
    selectedServiceMeta?.requiresIdentityVaultDocs &&
      (!hasPassportVaultFile || !hasResidencyVaultFile),
  );

  const selectedDocTypeName = useMemo(() => {
    if (selectedService) {
      return lang === "ar"
        ? selectedService.nameAr || selectedService.nameEn
        : selectedService.nameEn;
    }
    if (!watchedRequestType) return "";
    return t(selectedServiceMeta?.legacyCode ?? watchedRequestType);
  }, [selectedService, selectedServiceMeta, watchedRequestType, lang, t]);

  const selectService = useCallback(
    (code: string, prefill?: Partial<FormDataValues> | null) => {
      const targetCode = toCatalogServiceCode(code);
      const defaults = createEmptyNewRequestDefaults(targetCode);

      // Context-aware smart auto-prefills
      if (currentContext?.vault.bankIban) {
        if (currentContext.vault.bankIban.number) {
          defaults.iban = currentContext.vault.bankIban.number;
        }
        if (currentContext.vault.bankIban.fileId) {
          defaults.iban_file_id = currentContext.vault.bankIban.fileId;
        }
      }

      if (iqomahExpiryDate) {
        defaults.current_expiry_date = iqomahExpiryDate;
      }

      if (currentContext?.profile?.program) {
        const prog = currentContext.profile.program;
        const resolvedProgram = lang === "ar" ? prog.nameAr || prog.nameEn : prog.nameEn;
        defaults.current_major = resolvedProgram;
        defaults.major = resolvedProgram;
      }

      if (targetCode === "STIPEND_DISBURSEMENT") {
        const studentName =
          currentContext?.profile?.nameAr ||
          currentContext?.profile?.nameEn ||
          currentProfile?.arabicName ||
          currentProfile?.englishName ||
          currentProfile?.full_name ||
          "";
        const universityId =
          currentContext?.profile?.universityId ||
          currentProfile?.universityId ||
          currentProfile?.university_id ||
          "";
        defaults.petition_text = buildDefaultStipendPetitionAr({
          stipendReason: defaults.stipend_reason,
          studentName,
          universityId,
          major: defaults.major,
        });
      }

      if (targetCode === "ONE_WAY_TICKET") {
        defaults.trip_type = "one_way";
      } else if (targetCode === "RETURN_TICKET") {
        defaults.trip_type = "round_trip";
      }

      if (prefill) {
        Object.assign(defaults, prefill);
        defaults.request_type = targetCode;
      }

      setPostTicketSuccess(null);
      reset(defaults);
      setStep("FORM");
    },
    [currentContext, iqomahExpiryDate, lang, reset],
  );

  // Sync preselected service code when modal opens
  useEffect(() => {
    if (!open) {
      setPostTicketSuccess(null);
      setStep("PICKER");
      setSelectedCategory("ALL");
      setServiceSearch("");
      reset(createEmptyNewRequestDefaults(""));
      return;
    }
    if (effectivePreselectedCode) {
      selectService(effectivePreselectedCode, effectivePreselectedPrefill);
    }
  }, [
    open,
    effectivePreselectedCode,
    effectivePreselectedPrefill,
    selectService,
    reset,
  ]);

  // If context arrives after preselection, ensure IBAN / expiry / current_major get populated when still blank
  useEffect(() => {
    if (!open || step !== "FORM" || !currentContext) return;
    const bankIban = currentContext.vault.bankIban;
    if (bankIban?.number && !getValues("iban")) {
      setValue("iban", bankIban.number);
    }
    if (bankIban?.fileId && !getValues("iban_file_id")) {
      setValue("iban_file_id", bankIban.fileId);
    }
    if (currentContext.residencyExpiresAt && !getValues("current_expiry_date")) {
      setValue("current_expiry_date", currentContext.residencyExpiresAt);
    }
    if (currentContext.profile?.program && !getValues("current_major")) {
      const prog = currentContext.profile.program;
      setValue("current_major", lang === "ar" ? prog.nameAr || prog.nameEn : prog.nameEn);
    }
  }, [open, step, currentContext, lang, setValue, getValues]);

  const handleClose = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setPostTicketSuccess(null);
        hubCtx?.clearPreselectedService();
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, hubCtx],
  );

  const applyForVisaFromTicket = useCallback(() => {
    if (!postTicketSuccess) return;
    selectService("EXIT_REENTRY_VISA", {
      exit_date: postTicketSuccess.exit_date,
      return_date: postTicketSuccess.return_date,
      visa_validity_type: "return_before",
      return_to_ksa_before: postTicketSuccess.return_date,
    });
  }, [postTicketSuccess, selectService]);

  const onSubmit = async (values: FormDataValues) => {
    if (!canonicalCode) return;

    if (hasActiveRequest) {
      toast.error(t("active_request_exists"));
      return;
    }

    if (softBlockReason) {
      if (softBlockReason === "CLOSED") toast.error(t("doc_softblock_closed"));
      else if (softBlockReason === "IQOMAH_ONLY") toast.error(t("doc_softblock_iqomah_only"));
      else if (softBlockReason === "VISITOR_ONLY") toast.error(t("doc_softblock_visitor_only"));
      else if (softBlockReason === "NO_RESIDENCY") toast.error(t("doc_softblock_no_residency"));
      return;
    }

    if (missingIdentityVaultDocs) {
      toast.error(t("doc_preflight_missing_title"));
      return;
    }

    const built = buildAndValidateServicePayload(canonicalCode, values, {
      isEdit: false,
      studentResidencyExpiry,
      visaValidityExceeded,
      t,
    });
    if (!built.ok) {
      toast.error(built.errorMessage);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(selectedService?.id ? { documentTypeId: selectedService.id } : {}),
        request_type: canonicalCode,
        notes: values.notes,
        attachment_file_ids: built.attachmentFileIds,
        dynamic_data: built.dynamicData,
      };

      await api.post("/documents", payload);
      toast.success(t("doc_request_submitted_success"));
      onSuccess?.();
      void reloadContext();

      if (canonicalCode === "RETURN_TICKET" && residencyType === "IQOMAH") {
        setPostTicketSuccess({
          exit_date: values.departure_date,
          return_date: values.return_date,
        });
      } else {
        handleClose(false);
      }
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
    onOpenChange: handleClose,
    initialRows,
    initialProfile,
    initialSettings,
    onSuccess,
    trigger,
    t,
    lang,
    saving,
    setSaving,
    currentRows,
    currentProfile,
    currentSettings,
    currentDocTypes,
    currentContext,
    reloadContext,
    catalogServices,
    selectedService,
    selectedServiceMeta,
    canonicalCode,
    step,
    setStep,
    selectedCategory,
    setSelectedCategory,
    serviceSearch,
    setServiceSearch,
    selectService,
    postTicketSuccess,
    applyForVisaFromTicket,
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
    residencyType,
    studentResidencyType: residencyType === "IQOMAH" ? "IQOMAH" : "STUDENT_VISA",
    studentResidencyExpiry,
    iqomahExpiryDate,
    daysRemainingInIqomah,
    visaValidityExceeded,
    activeRequestCodes,
    hasActiveRequest,
    softBlockReason,
    hasPassportVaultFile,
    hasResidencyVaultFile,
    missingIdentityVaultDocs,
    selectedDocTypeName,
    onSubmit,
    setAddStudentDocOpen: hubCtx?.setAddStudentDocOpen,
  };
}

export type NewDocumentRequestState = ReturnType<typeof useNewDocumentRequest>;
