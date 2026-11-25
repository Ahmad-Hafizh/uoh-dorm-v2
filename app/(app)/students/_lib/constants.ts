import { z } from "zod";
import { StudentFormData } from "./types";
import {
  UNIVERSITY_ID_ERROR,
  isValidUniversityId,
  normalizeUniversityId,
} from "@/lib/university-id";

// ─── Zod Schema & Form Types ──────────────────────────────────────────────────

/**
 * Required when creating a student (the registration sheet): Arabic/English name, university ID,
 * nationality, phone, passport and residency number. Everything else is optional and is usually
 * filled in later in edit mode. Password is optional: empty → the university ID (e.g. S202120),
 * and the student must change it at first sign-in.
 */
export const studentFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "البريد الإلكتروني مطلوب / Email is required")
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email / بريد غير صالح"),
  password: z
    .string()
    .optional()
    .refine((v) => !v || v.length >= 8, "8+ characters / ٨ أحرف على الأقل"),
  arabicName: z.string().min(1, "الاسم بالعربي مطلوب / Arabic name is required"),
  englishName: z.string().min(1, "الاسم بالإنجليزية مطلوب / English name is required"),
  universityId: z
    .union([z.string(), z.number()])
    .transform((val) => String(val))
    .refine((v) => v.trim().length > 0, "الرقم الجامعي مطلوب / University ID is required")
    .refine(
      (v) => !v.trim() || isValidUniversityId(normalizeUniversityId(v)),
      `University ID ${UNIVERSITY_ID_ERROR}`,
    ),
  arrivalDate: z.string().optional().nullable(),
  programStudy: z.string().optional(),
  academicYear: z.string().optional(),
  residenceStatus: z.enum(["INSIDE_SAKAN", "OUTSIDE_SAKAN"]).default("INSIDE_SAKAN"),
  room_number: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  academicStatus: z.enum(["ACTIVE", "ON_LEAVE"]).default("ACTIVE"),
  adminNotes: z.string().optional().nullable(),
  nationality: z.string().min(1, "الجنسية مطلوبة / Nationality is required"),
  passport_number: z.string().min(1, "رقم الجواز مطلوب / Passport number is required"),
  passport_issue_date: z.string().optional(),
  passport_expiry: z.string().optional(),
  passport_issuing_office: z.string().optional(),
  residency_number: z
    .string()
    .min(1, "رقم الإقامة مطلوب / Residency number is required")
    .regex(
      /^[234]\d{9}$/,
      "١٠ أرقام تبدأ بـ ٢ أو ٣ أو ٤ / 10 digits starting with 2, 3 or 4",
    ),
  residency_expiry: z.string().optional(),
  residency_type: z.enum(["IQOMAH", "STUDENT_VISA"]).default("IQOMAH"),
  university_card_issue_date: z.string().optional(),
  university_card_expiry: z.string().optional(),
  phone: z.string().min(1, "رقم الهاتف مطلوب / Phone is required"),
  passport_file_id: z.string().nullable().optional(),
  residency_file_id: z.string().nullable().optional(),
});
export const EMPTY_FORM: StudentFormData = {
  email: "",
  password: "",
  arabicName: "",
  englishName: "",
  universityId: "",
  arrivalDate: "",
  programStudy: "",
  academicYear: "",
  residenceStatus: "INSIDE_SAKAN",
  room_number: "",
  address: "",
  academicStatus: "ACTIVE",
  adminNotes: "",
  nationality: "",
  passport_number: "",
  passport_issue_date: "",
  passport_expiry: "",
  passport_issuing_office: "",
  residency_number: "",
  residency_expiry: "",
  residency_type: "IQOMAH",
  university_card_issue_date: "",
  university_card_expiry: "",
  phone: "",
  passport_file_id: null,
  residency_file_id: null,
};
