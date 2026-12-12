"use client";

import React from "react";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { parseISODate } from "@/components/ui/date-picker";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";
import { EditDocumentRequestProps, EditFormDataValues } from "../_lib/editDocumentRequest";
import { useEditDocumentRequest } from "../_lib/useEditDocumentRequest";
import { buildAndValidateServicePayload } from "../_lib/requestHelpers";
import { EditDocumentRequestForm } from "./EditDocumentRequestForm";

export function EditDocumentRequest({
  open,
  onOpenChange,
  document: doc,
  studentProfile,
  documentsContext,
  systemSettings,
  onSuccess,
}: EditDocumentRequestProps) {
  const state = useEditDocumentRequest({
    open,
    onOpenChange,
    document: doc,
    studentProfile,
    documentsContext,
    systemSettings,
    onSuccess,
  });
  const { watch, setSaving, t, lang, documentsContext: effectiveContext } = state;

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

  const canonicalCode = doc
    ? toCatalogServiceCode(doc.documentType?.code || doc.request_type)
    : "";

  const studentResidencyExpiry =
    effectiveContext?.residencyExpiresAt ||
    studentProfile?.residency_expiry ||
    studentProfile?.residencyExpiry ||
    "—";

  const iqomahExpiryDate = React.useMemo(() => {
    const raw =
      effectiveContext?.residencyExpiresAt ||
      studentProfile?.residency_expiry ||
      studentProfile?.residencyExpiry;
    if (!raw || raw === "—") return null;
    return raw;
  }, [effectiveContext, studentProfile]);

  const daysRemainingInIqomah = React.useMemo(() => {
    if (!iqomahExpiryDate) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expDate = parseISODate(iqomahExpiryDate);
    if (!expDate) return null;
    return Math.max(0, Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [iqomahExpiryDate]);

  const visaValidityExceeded = React.useMemo(() => {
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

  // All hooks run before this guard so the hook order never changes between renders.
  if (!doc) return null;

  const badgeTitle =
    (lang === "ar"
      ? doc.documentType?.nameAr || doc.documentType?.nameEn
      : doc.documentType?.nameEn) || t(doc.request_type);

  const onSubmit = async (values: EditFormDataValues) => {
    const built = buildAndValidateServicePayload(canonicalCode, values, {
      isEdit: true,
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
        notes: values.notes,
        attachment_file_ids: built.attachmentFileIds,
        dynamic_data: built.dynamicData,
      };

      await api.patch(`/documents/${doc.id}`, payload);
      toast.success(t("request_updated_success"));
      onOpenChange(false);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pe-8">
            <DialogTitle>{t("edit_request")}</DialogTitle>
            <Badge
              variant="outline"
              className="rounded-full bg-primary/5 text-primary border-primary/20"
            >
              {badgeTitle}
            </Badge>
          </div>
          <DialogDescription className="sr-only">
            {t("doc_edit_request_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <EditDocumentRequestForm
          state={state}
          canonicalCode={canonicalCode}
          onSubmit={onSubmit}
          watchedPassportFile={watchedPassportFile}
          watchedDestination={watchedDestination}
          watchedTripType={watchedTripType}
          watchedDepartureDate={watchedDepartureDate}
          watchedReturnDate={watchedReturnDate}
          studentResidencyExpiry={studentResidencyExpiry}
          watchedVisaValidityType={watchedVisaValidityType}
          watchedReturnToKsaBefore={watchedReturnToKsaBefore}
          iqomahExpiryDate={iqomahExpiryDate}
          daysRemainingInIqomah={daysRemainingInIqomah}
          watchedDurationDays={watchedDurationDays}
          visaValidityExceeded={visaValidityExceeded}
          watchedAddressedTo={watchedAddressedTo}
          watchedAddressedToOther={watchedAddressedToOther}
          watchedLetterLanguage={watchedLetterLanguage}
          watchedDeliveryMethod={watchedDeliveryMethod}
          watchedAttachments={watchedAttachments}
          doc={doc}
        />
      </DialogContent>
    </Dialog>
  );
}
