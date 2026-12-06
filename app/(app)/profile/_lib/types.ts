export type ResidenceStatus = "INSIDE_SAKAN" | "OUTSIDE_SAKAN";
export type AcademicStatus = "ACTIVE" | "ON_LEAVE";
export type ResidencyType = "IQOMAH" | "STUDENT_VISA";
export interface ProfileEditSettings {
  allowArabicName: boolean;
  allowEnglishName: boolean;
  allowPhone: boolean;
  allowNationality: boolean;
  allowUniversityId: boolean;
  allowProgramStudy: boolean;
  allowAcademicYear: boolean;
  allowArrivalDate: boolean;
  allowResidenceStatus: boolean;
  allowRoomNumber: boolean;
  allowAddress: boolean;
  allowPassportInfo: boolean;
  allowIqamahInfo: boolean;
  allowDocumentsUpload: boolean;
}
export interface ProfileData {
  id?: string;
  user_id?: string;
  email?: string | null;
  arabicName?: string;
  englishName?: string;
  arabic_name?: string;
  english_name?: string;
  full_name?: string;

  universityId?: string | number;
  university_id?: string | number;

  arrivalDate?: string | Date | null;
  arrival_date?: string | Date | null;

  programStudy?: string;
  program_study?: string;
  program?: string;

  academicYear?: string;
  academic_year?: string;

  passportNumber?: string;
  passport_number?: string;
  passportExpiry?: string;
  passport_expiry?: string;

  iqamahNumber?: string;
  iqamah_number?: string;
  iqomah_number?: string;
  iqamahExpiry?: string;
  iqamah_expiry?: string;
  iqomah_expiry?: string;

  residencyNumber?: string;
  residency_number?: string;
  residencyExpiry?: string;
  residency_expiry?: string;
  residencyType?: ResidencyType;
  residency_type?: ResidencyType;

  residenceStatus?: ResidenceStatus | string;
  residence_status?: ResidenceStatus | string;

  roomNumber?: string | null;
  room_number?: string | null;

  address?: string | null;

  academicStatus?: AcademicStatus | string;
  academic_status?: AcademicStatus | string;

  adminNotes?: string | null;
  admin_notes?: string | null;

  nationality?: string;
  phone?: string;
  building?: string;
  passport_file_id?: string | null;
  iqomah_file_id?: string | null;
  residency_file_id?: string | null;
}
export interface ProfileProps {
  initialProfile?: ProfileData | null;
}
