import { DocumentRequestItem, StudentProfileData } from "./newDocumentRequest";

export interface EditDocumentRequestProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: DocumentRequestItem | null;
  studentProfile?: StudentProfileData | null;
  systemSettings?: { is_ticket_window_open: boolean };
  onSuccess?: () => void;
}
export interface EditFormDataValues {
  notes: string;
  attachment_file_ids: string[];
  destination: string;
  trip_type: "one_way" | "round_trip";
  departure_date: string;
  return_date: string;
  new_passport_number: string;
  date_of_issue: string;
  date_of_expiry: string;
  issuing_office: string;
  passport_file: string | null;
  visa_validity_type: "return_before" | "duration_days";
  return_to_ksa_before: string;
  duration_days: number | string;
  // Dynamic fields for letter_of_enrollment
  addressed_to: string;
  addressed_to_other: string;
  letter_language: "ar" | "en";
  delivery_method: "softcopy" | "hardcopy";
}
