import React from "react";
import type {
  DocumentTypeItem,
  DocumentsContextData,
  DynamicData,
  FormDataValues,
  StudentRequestSnapshotDto,
} from "./types";

export interface DocumentRequestItem {
  id: string;
  user_id: string;
  user_name: string;
  request_type: string;
  documentTypeId?: string;
  documentType?: DocumentTypeItem | null;
  notes?: string | null;
  attachment_file_ids?: string[] | null;
  status: string;
  statusCode?: string;
  admin_note?: string | null;
  dynamic_data?: DynamicData | null;
  studentSnapshot?: StudentRequestSnapshotDto | null;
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
  documentTypes?: DocumentTypeItem[];
  documentsContext?: DocumentsContextData | null;
  preselectedServiceCode?: string | null;
  preselectedPrefill?: Partial<FormDataValues> | null;
  onReloadContext?: () => void | Promise<void>;
  onSuccess?: () => void;
  trigger?: React.ReactNode;
}

export type { FormDataValues };

export function createEmptyNewRequestDefaults(
  requestType = "",
): FormDataValues {
  return {
    request_type: requestType,
    notes: "",
    attachment_file_ids: [],
    destination_country: "",
    destination_airport_code: "",
    itinerary: "",
    origin: "Hail (HAS)",
    destination: "",
    trip_type: "round_trip",
    departure_date: "",
    return_date: "",
    travel_date: "",
    paid_amount: "",
    paid_currency: "USD",
    sar_amount: "",
    ticket_file_id: null,
    iban: "",
    iban_file_id: null,
    save_iban_to_vault: true,
    graduation_certificate_file_id: null,
    stipend_reason: "NEW_STUDENT_MONTHLY",
    college: "",
    major: "",
    last_stipend_received: "",
    request_reason: "",
    petition_text: "",
    aid_reason: "",
    current_expiry_date: "",
    exit_date: "",
    visa_validity_type: "return_before",
    return_to_ksa_before: "",
    duration_days: "",
    pledge_accepted: false,
    educational_visa_file_ids: [],
    semester: "FIRST",
    reason: "",
    target_university: "",
    target_university_other: "",
    current_major: "",
    target_major: "",
    has_international_license: false,
    international_license_file_id: null,
    new_passport_number: "",
    date_of_issue: "",
    date_of_expiry: "",
    issuing_office: "",
    passport_file: null,
    addressed_to: "Bank",
    addressed_to_other: "",
    letter_language: "ar",
    delivery_method: "softcopy",
    purpose: "",
  };
}
