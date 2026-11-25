export interface DynamicData {
  origin?: string;
  destination?: string;
  trip_type?: "one_way" | "round_trip" | string;
  departure_date?: string;
  return_date?: string | null;
  // Update passport fields
  new_passport_number?: string;
  date_of_issue?: string;
  date_of_expiry?: string;
  issuing_office?: string;
  passport_file?: string | null;
  passport_file_id?: string | null;
  // Exit/re-entry visa fields
  visa_validity_type?: "return_before" | "duration_days" | string;
  return_to_ksa_before?: string | null;
  duration_days?: number | string | null;
  resident_id_expiry?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form JSON payload of v1 document requests
  [key: string]: any;
}
export interface DocumentRequest {
  id: string;
  user_id: string;
  user_name: string;
  created_at: string;
  request_type: string;
  notes: string;
  attachment_file_ids: string[];
  status: string;
  admin_note: string;
  dynamic_data?: DynamicData | null;
  result_file_id?: string | null;
}
export interface StudentProfile {
  id?: string;
  user_id?: string;
  full_name?: string;
  arabicName?: string;
  englishName?: string;
  universityId?: string;
  university_id?: string;
  nationality?: string;
  phone?: string;
  programStudy?: string;
  program_study?: string;
  roomNumber?: string;
  room_number?: string;
  passportNumber?: string;
  passport_number?: string;
  passportExpiry?: string;
  passport_expiry?: string;
  passportIssueDate?: string;
  passport_issue_date?: string;
  passportIssuingOffice?: string;
  passport_issuing_office?: string;
  residencyNumber?: string;
  residency_number?: string;
  residencyExpiry?: string;
  residency_expiry?: string;
  residencyType?: "IQOMAH" | "STUDENT_VISA" | string;
  residency_type?: "IQOMAH" | "STUDENT_VISA" | string;
  passport_file_id?: string | null;
  residency_file_id?: string | null;
  iqomah_file_id?: string | null;
  universityCardUrl?: string | null;
  university_card_url?: string | null;
  universityCardIssueDate?: string | null;
  university_card_issue_date?: string | null;
  universityCardExpiry?: string | null;
  university_card_expiry?: string | null;
}

export interface OwnedDocumentType {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  active: boolean;
  hasNumber: boolean;
  hasIssueDate: boolean;
  hasExpiryDate: boolean;
  hasIssuedBy: boolean;
  studentCanUpload: boolean;
}

export interface StudentCustomDoc {
  id: string;
  documentTypeId?: string | null;
  documentType?: OwnedDocumentType | null;
  customName?: string | null;
  number?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  issuedBy?: string | null;
  fileId?: string | null;
}

export interface CustomRequestType {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  isSystem: boolean;
  isActive: boolean;
  isOpen: boolean;
  iqomahOnly: boolean;
  requiresAttachment: boolean;
  requiresResultFile: boolean;
}
export interface SystemSettingData {
  id?: string;
  is_ticket_window_open: boolean;
  print_letterhead_url?: string | null;
  print_logo_url?: string | null;
  print_header_title_ar?: string | null;
  print_header_subtitle_ar?: string | null;
  print_header_title_en?: string | null;
  print_header_subtitle_en?: string | null;
  print_layout_style?: "standard" | "custom_image" | string;
  print_signature_name?: string | null;
  print_footer_text?: string | null;
  updated_at?: string;
}
export interface FormDataValues {
  request_type: string;
  notes: string;
  attachment_file_ids: string[];
  // Dynamic fields for return_ticket
  origin: string;
  destination: string;
  trip_type: "one_way" | "round_trip";
  departure_date: string;
  return_date: string;
  // Dynamic fields for update_passport
  new_passport_number: string;
  date_of_issue: string;
  date_of_expiry: string;
  issuing_office: string;
  passport_file: string | null;
}
