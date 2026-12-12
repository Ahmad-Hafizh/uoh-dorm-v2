import { z } from "zod";
import { studentFormSchema } from "./constants";

export type ResidenceStatus = "INSIDE_SAKAN" | "OUTSIDE_SAKAN";
export type AcademicStatus = "ACTIVE" | "ON_LEAVE";
export type ResidencyType = "IQOMAH" | "STUDENT_VISA";
export type SortField =
  | "name"
  | "universityId"
  | "nationality"
  | "academicStatus"
  | "residenceStatus"
  | "program"
  | "residency_expiry";
export type SortOrder = "asc" | "desc";
export interface Student {
  id: string;
  email?: string | null;
  arabicName?: string;
  englishName?: string;
  full_name?: string;
  universityId?: string | number;
  arrivalDate?: string | null;
  programStudy?: string;
  academicYear?: string;
  residenceStatus?: ResidenceStatus;
  room_number?: string | null;
  address?: string | null;
  academicStatus?: AcademicStatus;
  adminNotes?: string | null;
  nationality: string;
  passport_number: string;
  passport_issue_date?: string | null;
  passport_expiry: string;
  passport_issuing_office?: string | null;
  /** renamed from iqomah_number */
  residency_number: string;
  /** renamed from iqomah_expiry */
  residency_expiry: string;
  residency_type?: ResidencyType;
  university_card_issue_date?: string | null;
  university_card_expiry?: string | null;
  phone: string;
  building?: string;
  program?: string;
  academic_year?: string;
  passport_file_id: string | null;
  /** renamed from iqomah_file_id */
  residency_file_id: string | null;
  /** v1 aliases some responses still carry */
  iqomah_number?: string;
  iqomah_expiry?: string;
  iqomah_file_id?: string | null;
  isStaffAssistant?: boolean;
  staffPreset?: string | null;
  staffTitle?: string | null;
}
export interface StudyProgram {
  id: string;
  nameEn: string;
  nameAr: string | null;
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}
export type StudentFormData = z.infer<typeof studentFormSchema>;
