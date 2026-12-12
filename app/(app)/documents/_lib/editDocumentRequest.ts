import { DocumentRequestItem, StudentProfileData } from "./newDocumentRequest";
import type { DocumentsContextData } from "./types";

export interface EditDocumentRequestProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: DocumentRequestItem | null;
  studentProfile?: StudentProfileData | null;
  documentsContext?: DocumentsContextData | null;
  systemSettings?: { is_ticket_window_open: boolean };
  onSuccess?: () => void;
}

export interface EditFormDataValues {
  notes: string;
  attachment_file_ids: string[];
  // Ticket fields
  destination_country: string;
  destination_airport_code: string;
  itinerary: string;
  destination: string;
  trip_type: "one_way" | "round_trip";
  departure_date: string;
  return_date: string;
  // Reimbursement fields
  travel_date: string;
  paid_amount: string;
  paid_currency: string;
  sar_amount: string;
  ticket_file_id: string | null;
  // Shared IBAN fields
  iban: string;
  iban_file_id: string | null;
  save_iban_to_vault: boolean;
  // Financial allowances & aid
  graduation_certificate_file_id: string | null;
  stipend_reason: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH";
  college: string;
  major: string;
  last_stipend_received: string;
  request_reason: string;
  petition_text: string;
  aid_reason: string;
  // Immigration fields
  current_expiry_date: string;
  exit_date: string;
  visa_validity_type: "return_before" | "duration_days";
  return_to_ksa_before: string;
  duration_days: number | string;
  pledge_accepted: boolean;
  educational_visa_file_ids: string[];
  // Academic fields
  semester: "FIRST" | "SECOND" | "BOTH";
  reason: string;
  target_university: string;
  target_university_other: string;
  current_major: string;
  target_major: string;
  // Car purchase
  has_international_license: boolean;
  international_license_file_id: string | null;
  // Update passport
  new_passport_number: string;
  date_of_issue: string;
  date_of_expiry: string;
  issuing_office: string;
  passport_file: string | null;
  // Letter of enrollment
  addressed_to: string;
  addressed_to_other: string;
  letter_language: "ar" | "en" | "both";
  delivery_method: "softcopy" | "hardcopy";
  purpose: string;
}
