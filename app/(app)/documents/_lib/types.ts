export interface DynamicData {
  // Ticket fields (RETURN_TICKET & ONE_WAY_TICKET)
  destination_country?: string;
  destination_airport_code?: string;
  itinerary?: string;
  origin?: string;
  destination?: string;
  trip_type?: "one_way" | "round_trip" | string;
  departure_date?: string;
  return_date?: string | null;
  // Ticket reimbursement fields
  travel_date?: string;
  paid_amount?: number | string;
  paid_currency?: string;
  sar_amount?: number | string;
  ticket_file_id?: string | null;
  // Shared IBAN vault fields
  iban?: string;
  iban_file_id?: string | null;
  save_iban_to_vault?: boolean;
  // Financial allowances & aid
  graduation_certificate_file_id?: string | null;
  stipend_reason?: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH" | string;
  aid_reason?: string;
  // Immigration fields
  current_expiry_date?: string;
  exit_date?: string | null;
  visa_validity_type?: "return_before" | "duration_days" | string | null;
  return_to_ksa_before?: string | null;
  duration_days?: number | string | null;
  resident_id_expiry?: string | null;
  pledge_accepted?: boolean;
  pledge_accepted_at?: string;
  pledge_text_ar?: string;
  educational_visa_file_ids?: string[];
  // Academic fields
  semester?: "FIRST" | "SECOND" | "BOTH" | string;
  reason?: string;
  target_university?: string;
  target_university_other?: string | null;
  current_major?: string;
  target_major?: string;
  // Car purchase authorization
  has_international_license?: boolean;
  international_license_file_id?: string | null;
  // Update passport fields
  new_passport_number?: string;
  date_of_issue?: string;
  date_of_expiry?: string;
  issuing_office?: string;
  passport_file?: string | null;
  passport_file_id?: string | null;
  // Letter of enrollment fields
  addressed_to?: string;
  addressed_to_other?: string | null;
  letter_language?: "ar" | "en" | "both" | string;
  delivery_method?: "softcopy" | "hardcopy" | string;
  purpose?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- extensible JSON payload for custom services
  [key: string]: any;
}

export interface StudentRequestSnapshotDto {
  nameEn: string | null;
  nameAr: string | null;
  universityId: string | null;
  residencyNumber: string | null;
  residencyType: "IQOMAH" | "VISITOR" | "NONE";
  residencyExpiresAt: string | null;
  nationality: string | null;
  phone: string | null;
  programName: string | null;
  programNameAr: string | null;
  passportFileId: string | null;
  residencyFileId: string | null;
  capturedAt: string;
}

export interface DocumentRequest {
  id: string;
  user_id: string;
  user_name: string;
  created_at: string;
  updated_at?: string | null;
  request_type: string;
  documentTypeId?: string;
  documentType?: DocumentTypeItem | null;
  notes: string;
  attachment_file_ids: string[];
  status: string;
  statusCode?: string;
  admin_note: string;
  dynamic_data?: DynamicData | null;
  studentSnapshot?: StudentRequestSnapshotDto | null;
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
  photoUrl?: string | null;
  photo_url?: string | null;
  highSchoolCertificateUrl?: string | null;
  high_school_certificate_url?: string | null;
  bankIbanLetterUrl?: string | null;
  bank_iban_letter_url?: string | null;
  universityCardUrl?: string | null;
  university_card_url?: string | null;
  universityCardIssueDate?: string | null;
  university_card_issue_date?: string | null;
  universityCardExpiry?: string | null;
  university_card_expiry?: string | null;
  documents?: StudentVaultDoc[];
}

/** Unified Catalog item (DocumentType) — handles both self-uploaded docs and requestable services. */
export interface DocumentTypeItem {
  id: string;
  code: string;
  nameEn: string;
  nameAr?: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  category?: string;
  sortOrder?: number;
  isSystem: boolean;
  active: boolean;
  canSelfUpload: boolean;
  canRequest: boolean;
  isOpen: boolean;
  allowMultiple: boolean;
  savesToVault: boolean;
  hideWhenExpired: boolean;
  iqomahOnly: boolean;
  requiresAttachment: boolean;
  requiresResultFile: boolean;
  hasNumber: boolean;
  hasIssueDate: boolean;
  hasExpiryDate: boolean;
  hasIssuedBy: boolean;
}

export interface StudentVaultDoc {
  id: string;
  type?: string | null;
  documentTypeId?: string | null;
  documentType?: Pick<
    DocumentTypeItem,
    "id" | "code" | "nameEn" | "nameAr" | "hideWhenExpired"
  > | null;
  nameEn?: string | null;
  nameAr?: string | null;
  customName?: string | null;
  source?: "SELF_UPLOAD" | "STAFF_ENTRY" | "REQUEST_FULFILLED" | string;
  fileId?: string | null;
  fileUrl?: string | null;
  number?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  issuedBy?: string | null;
}

export interface DocumentsContextProgram {
  id: string;
  nameEn: string;
  nameAr: string | null;
}

export interface DocumentsContextProfile {
  userId: string;
  nameEn: string | null;
  nameAr: string | null;
  universityId: string | null;
  email: string | null;
  nationality: string | null;
  phone: string | null;
  programId: string | null;
  program: DocumentsContextProgram | null;
  academicYear: string | null;
  academicStatus: string | null;
  residenceStatus: string | null;
  roomNumber: string | null;
}

export interface DocumentsContextData {
  profile: DocumentsContextProfile | null;
  residencyType: "IQOMAH" | "VISITOR" | "NONE";
  residencyNumber: string | null;
  residencyExpiresAt: string | null;
  vault: {
    passport: StudentVaultDoc | null;
    residency: StudentVaultDoc | null;
    bankIban: StudentVaultDoc | null;
  };
  recentCompletedTickets: number;
  programs: DocumentsContextProgram[];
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
  // Ticket fields
  destination_country: string;
  destination_airport_code: string;
  itinerary: string;
  origin: string;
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
