import { z } from "zod";
import { StudentFormData } from "./types";

// ─── Zod Schema & Form Types ──────────────────────────────────────────────────

export const studentFormSchema = z.object({
  email: z.string().optional(),
  password: z.string().optional(),
  arabicName: z.string().min(1, "الاسم بالعربي مطلوب / Arabic name is required"),
  englishName: z.string().min(1, "الاسم بالإنجليزية مطلوب / English name is required"),
  universityId: z
    .union([z.string(), z.number()])
    .transform((val) => String(val))
    .refine((v) => v.trim().length > 0, "الرقم الجامعي مطلوب / University ID is required"),
  arrivalDate: z.string().optional().nullable(),
  programStudy: z.string().min(1, "البرنامج الأكاديمي مطلوب / Academic program is required"),
  academicYear: z.string().min(1, "السنة الدراسية مطلوبة / Academic year is required"),
  residenceStatus: z.enum(["INSIDE_SAKAN", "OUTSIDE_SAKAN"]).default("INSIDE_SAKAN"),
  room_number: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  academicStatus: z.enum(["ACTIVE", "ON_LEAVE"]).default("ACTIVE"),
  adminNotes: z.string().optional().nullable(),
  nationality: z.string().min(1, "الجنسية مطلوبة / Nationality is required"),
  passport_number: z.string().min(1, "رقم الجواز مطلوب / Passport number is required"),
  passport_expiry: z.string().min(1, "تاريخ انتهاء الجواز مطلوب / Passport expiry is required"),
  residency_number: z
    .string()
    .min(10, "Nomor identitas minimal 10 digit")
    .regex(/^[234]\d{9}$/, "Nomor identitas harus 10 digit dan diawali dengan angka 2, 3, atau 4"),
  residency_expiry: z.string().min(1, "تاريخ انتهاء الهوية مطلوب / Identity expiry is required"),
  residency_type: z.enum(["IQOMAH", "STUDENT_VISA"]).default("IQOMAH"),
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
  academicYear: "2026/2027",
  residenceStatus: "INSIDE_SAKAN",
  room_number: "",
  address: "",
  academicStatus: "ACTIVE",
  adminNotes: "",
  nationality: "",
  passport_number: "",
  passport_expiry: "",
  residency_number: "",
  residency_expiry: "",
  residency_type: "IQOMAH",
  phone: "",
  passport_file_id: null,
  residency_file_id: null,
};
