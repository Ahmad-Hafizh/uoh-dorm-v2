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
import { EditDocumentRequestProps, EditFormDataValues } from "../_lib/editDocumentRequest";
import { useEditDocumentRequest } from "../_lib/useEditDocumentRequest";
import { EditDocumentRequestForm } from "./EditDocumentRequestForm";
import type { DynamicData } from "../_lib/types";

export function EditDocumentRequest({
  open,
  onOpenChange,
  document: doc,
  studentProfile,
  systemSettings,
  onSuccess,
}: EditDocumentRequestProps) {
  const state = useEditDocumentRequest({
    open,
    onOpenChange,
    document: doc,
    studentProfile,
    systemSettings,
    onSuccess,
  });
  const { watch, setSaving, t } = state;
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
  const studentResidencyExpiry =
    studentProfile?.residency_expiry || studentProfile?.residencyExpiry || "—";
  const iqomahExpiryDate = React.useMemo(() => {
    const raw = studentProfile?.residency_expiry || studentProfile?.residencyExpiry;
    if (!raw || raw === "—") return null;
    return raw;
  }, [studentProfile]);
  const daysRemainingInIqomah = React.useMemo(() => {
    if (!iqomahExpiryDate) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expDate = parseISODate(iqomahExpiryDate);
    if (!expDate) return null;
    return Math.max(0, Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  }, [iqomahExpiryDate]);
  const visaValidityExceeded = React.useMemo(() => {
    if (doc?.request_type !== "exit_reentry_visa" || !iqomahExpiryDate) {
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
    doc?.request_type,
    iqomahExpiryDate,
    watchedVisaValidityType,
    watchedReturnToKsaBefore,
    watchedDurationDays,
    daysRemainingInIqomah,
  ]);
  // All hooks run before this guard so the hook order never changes between renders.
  if (!doc) return null;
  const onSubmit = async (values: EditFormDataValues) => {
    setSaving(true);
    try {
      let dynamicDataPayload: DynamicData | null = doc.dynamic_data || null;
      let attachmentsPayload: string[] = values.attachment_file_ids;

      if (doc.request_type === "return_ticket") {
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
        dynamicDataPayload = {
          origin: "Hail (HAS)",
          destination: values.destination,
          trip_type: values.trip_type,
          departure_date: values.departure_date,
          return_date: values.trip_type === "round_trip" ? values.return_date : null,
        };
        attachmentsPayload = [];
      } else if (doc.request_type === "update_passport") {
        if (
          !values.new_passport_number ||
          !values.date_of_issue ||
          !values.date_of_expiry ||
          !values.issuing_office
        ) {
          toast.error(t("doc_fill_passport_fields"));
          setSaving(false);
          return;
        }
        dynamicDataPayload = {
          new_passport_number: values.new_passport_number,
          date_of_issue: values.date_of_issue,
          date_of_expiry: values.date_of_expiry,
          issuing_office: values.issuing_office,
          passport_file: values.passport_file,
          passport_file_id: values.passport_file,
        };
        attachmentsPayload = values.passport_file ? [values.passport_file] : [];
      } else if (doc.request_type === "exit_reentry_visa") {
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
        dynamicDataPayload = {
          visa_validity_type: values.visa_validity_type,
          return_to_ksa_before:
            values.visa_validity_type === "return_before" ? values.return_to_ksa_before : null,
          duration_days:
            values.visa_validity_type === "duration_days" ? Number(values.duration_days) : null,
          resident_id_expiry: studentResidencyExpiry,
        };
      } else if (doc.request_type === "letter_of_enrollment") {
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
        dynamicDataPayload = {
          addressed_to: values.addressed_to,
          addressed_to_other:
            values.addressed_to === "Other" ? values.addressed_to_other.trim() : null,
          letter_language: values.letter_language,
          delivery_method: values.delivery_method,
        };
        attachmentsPayload = [];
      }

      const payload = {
        notes: values.notes,
        attachment_file_ids: attachmentsPayload,
        dynamic_data: dynamicDataPayload,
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
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pe-8">
            <DialogTitle>{t("edit_request")}</DialogTitle>
            <Badge
              variant="outline"
              className="rounded-full bg-primary/5 text-primary border-primary/20"
            >
              {t(doc.request_type)}
            </Badge>
          </div>
          <DialogDescription className="sr-only">
            {t("doc_edit_request_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <EditDocumentRequestForm
          state={state}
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
