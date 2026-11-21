import React from "react";
import type { DynamicData } from "./types";

export interface DocumentRequestItem {
  id: string;
  user_id: string;
  user_name: string;
  request_type: string;
  notes?: string | null;
  attachment_file_ids?: string[] | null;
  status: string;
  admin_note?: string | null;
  dynamic_data?: DynamicData | null;
  result_file_id?: string | null;
  created_at: string;
  updated_at?: string | null;
}
export interface StudentProfileData {
  id?: string | null;
  user_id?: string | null;
  full_name?: string | null;
  arabicName?: string | null;
  englishName?: string | null;
  residency_type?: string | null;
  residencyType?: string | null;
  residency_number?: string | null;
  residencyNumber?: string | null;
  residency_expiry?: string | null;
  residencyExpiry?: string | null;
  passport_number?: string | null;
  passportNumber?: string | null;
  passport_expiry?: string | null;
  passportExpiry?: string | null;
  passport_issue_date?: string | null;
  passportIssueDate?: string | null;
  passport_issuing_office?: string | null;
  passportIssuingOffice?: string | null;
  passport_file_id?: string | null;
  passportFileId?: string | null;
  residency_file_id?: string | null;
  residencyFileId?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form JSON payload of v1 student profile responses
  [key: string]: any;
}
export interface NewDocumentRequestProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows?: DocumentRequestItem[];
  studentProfile?: StudentProfileData | null;
  systemSettings?: { is_ticket_window_open: boolean };
  onSuccess?: () => void;
  trigger?: React.ReactNode;
}
export interface FormDataValues {
  request_type: string;
  notes: string;
  attachment_file_ids: string[];
  origin: string;
  destination: string;
  trip_type: "one_way" | "round_trip";
  departure_date: string;
  return_date: string;
  new_passport_number: string;
  date_of_issue: string;
  date_of_expiry: string;
  issuing_office: string;
  passport_file: string | null;
  // Dynamic fields for exit_reentry_visa
  visa_validity_type: "return_before" | "duration_days";
  return_to_ksa_before: string;
  duration_days: number | string;
  // Dynamic fields for letter_of_enrollment
  addressed_to: string;
  addressed_to_other: string;
  letter_language: "ar" | "en";
  delivery_method: "softcopy" | "hardcopy";
}
export const ALL_TYPES = [
  "iqomah_renewal",
  "return_ticket",
  "letter_of_enrollment",
  "exit_reentry_visa",
  "update_passport",
  "other",
];
