import type { FieldType, FormField, ProfileFieldKey } from "@/lib/forms/fields";
import { formatUniversityId } from "@/lib/university-id";

export interface StudentPrefillProfile {
  universityId: string;
  name: string;
  arabicName: string | null;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  program: string | null;
  programAr: string | null;
  academicYear: string | null;
  residenceStatus: string | null;
  room: string | null;
  address: string | null;
  arrivalDate: string | null;
  passportNumber: string | null;
  passportExpiry: string | null;
  passportFileId: string | null;
  iqomahNumber: string | null;
  iqomahExpiry: string | null;
  iqomahFileId: string | null;
}

export type ProfileFieldGroup = "identity" | "academic" | "documents";

export interface ProfileFieldDefinition {
  key: ProfileFieldKey;
  group: ProfileFieldGroup;
  defaultType: FieldType;
  labelKey: string;
}

/**
 * Schema-backed catalog of student data fields available in User, Student, Program,
 * and StudentDocument (PASSPORT / RESIDENCY). Used by the Form Editor "+ Add field" picker.
 */
export const PROFILE_FIELD_CATALOG: readonly ProfileFieldDefinition[] = [
  // Identity & Contact
  { key: "full_name", group: "identity", defaultType: "text", labelKey: "form_pf_full_name" },
  { key: "arabic_name", group: "identity", defaultType: "text", labelKey: "form_pf_arabic_name" },
  { key: "email", group: "identity", defaultType: "email", labelKey: "form_pf_email" },
  { key: "phone", group: "identity", defaultType: "tel", labelKey: "form_pf_phone" },
  { key: "nationality", group: "identity", defaultType: "text", labelKey: "form_pf_nationality" },
  // Academic & Housing
  { key: "program", group: "academic", defaultType: "text", labelKey: "form_pf_program" },
  { key: "academic_year", group: "academic", defaultType: "text", labelKey: "form_pf_academic_year" },
  { key: "room_number", group: "academic", defaultType: "text", labelKey: "form_pf_room_number" },
  { key: "residence_status", group: "academic", defaultType: "text", labelKey: "form_pf_residence_status" },
  { key: "address", group: "academic", defaultType: "text", labelKey: "form_pf_address" },
  { key: "arrival_date", group: "academic", defaultType: "date", labelKey: "form_pf_arrival_date" },
  // Official Documents (Vault)
  { key: "passport_number", group: "documents", defaultType: "text", labelKey: "form_pf_passport_number" },
  { key: "passport_expiry", group: "documents", defaultType: "date", labelKey: "form_pf_passport_expiry" },
  { key: "passport_file", group: "documents", defaultType: "file", labelKey: "form_pf_passport_file" },
  { key: "iqomah_number", group: "documents", defaultType: "text", labelKey: "form_pf_iqomah_number" },
  { key: "iqomah_expiry", group: "documents", defaultType: "date", labelKey: "form_pf_iqomah_expiry" },
  { key: "iqomah_file", group: "documents", defaultType: "file", labelKey: "form_pf_iqomah_file" },
] as const;

const EXCLUDED_KEYWORDS = [
  "emergency",
  "parent",
  "father",
  "mother",
  "guardian",
  "roommate",
  "friend",
  "relative",
  "companion",
  "other",
  "preferred",
  "new ",
  "desired",
  "طوارئ",
  "ولي",
  "الاب",
  "اب ",
  "الام",
  "ام ",
  "زميل",
  "مرافق",
  "اخر",
  "المفضل",
  "جديد",
];

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

function normalizeLabel(raw: string): string {
  return raw
    .trim()
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\((optional|required|اختياري|مطلوب)\)/gi, " ")
    .replace(/[*:#؟?!.,/\\_\-()[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EXACT_ENGLISH_NAME = new Set([
  "english name",
  "name en",
  "name english",
  "name in english",
  "full name english",
  "full name in english",
  "student name english",
  "الاسم بالانجليزي",
  "الاسم بالانجليزيه",
  "الاسم باللغه الانجليزيه",
  "الاسم انجليزي",
]);

const EXACT_ARABIC_NAME = new Set([
  "arabic name",
  "name ar",
  "name arabic",
  "name in arabic",
  "full name arabic",
  "full name in arabic",
  "student name arabic",
  "الاسم بالعربي",
  "الاسم بالعربيه",
  "الاسم باللغه العربيه",
  "الاسم عربي",
]);

const EXACT_NAME = new Set([
  "name",
  "full name",
  "fullname",
  "student name",
  "your name",
  "student full name",
  "الاسم",
  "الاسم الكامل",
  "الاسم بالكامل",
  "اسم الطالب",
  "الاسم الثلاثي",
  "الاسم الرباعي",
  "اسمك",
]);

const EXACT_EMAIL = new Set([
  "email",
  "e mail",
  "email address",
  "student email",
  "university email",
  "your email",
  "البريد",
  "البريد الالكتروني",
  "الايميل",
  "ايميل",
  "البريد الجامعي",
]);

const EXACT_PHONE = new Set([
  "phone",
  "phone number",
  "mobile",
  "mobile number",
  "whatsapp",
  "whatsapp number",
  "contact number",
  "tel",
  "telephone",
  "الجوال",
  "رقم الجوال",
  "الهاتف",
  "رقم الهاتف",
  "رقم التليفون",
  "الواتساب",
  "رقم الواتساب",
  "واتساب",
  "رقم التواصل",
]);

const EXACT_ROOM = new Set([
  "room",
  "room number",
  "room no",
  "room num",
  "dorm room",
  "housing room",
  "الغرفه",
  "رقم الغرفه",
  "الحجره",
  "رقم الحجره",
]);

const EXACT_NATIONALITY = new Set([
  "nationality",
  "country",
  "citizenship",
  "الجنسيه",
  "البلد",
  "الدوله",
]);

const EXACT_PROGRAM = new Set([
  "program",
  "major",
  "department",
  "faculty",
  "college",
  "study program",
  "academic program",
  "التخصص",
  "البرنامج",
  "البرنامج الدراسي",
  "القسم",
  "الكليه",
]);

const EXACT_ACADEMIC_YEAR = new Set([
  "academic year",
  "study year",
  "year",
  "level",
  "academic level",
  "السنه الدراسيه",
  "المستوى",
  "المستوى الدراسي",
]);

const EXACT_UNIVERSITY_ID = new Set([
  "university id",
  "student id",
  "id number",
  "uoh id",
  "الرقم الجامعي",
  "رقم الطالب",
  "الرقم الاكاديمي",
]);

const EXACT_PASSPORT_NUMBER = new Set([
  "passport",
  "passport number",
  "passport no",
  "جواز السفر",
  "رقم جواز السفر",
  "رقم الجواز",
]);

const EXACT_IQOMAH_NUMBER = new Set([
  "iqomah",
  "iqama",
  "iqomah number",
  "iqama number",
  "residency number",
  "الاقامه",
  "رقم الاقامه",
]);

const SCALAR_TYPES = new Set(["text", "email", "tel", "number", "date"]);

function fitFieldType(field: FormField, rawValue: string | null | undefined): string | null {
  const val = rawValue?.trim();
  if (!val) return null;

  if (field.type === "file") {
    return /^[a-zA-Z0-9_-]{1,128}$/.test(val) ? val : null;
  }

  if (field.type === "select" || field.type === "single_choice") {
    const lower = val.toLocaleLowerCase();
    const matched = (field.options ?? []).find((opt) => opt.trim().toLocaleLowerCase() === lower);
    return matched ?? null;
  }

  if (!SCALAR_TYPES.has(field.type)) return null;

  if (field.type === "number") {
    const cleaned = val.replace(/^s/i, "");
    return /^-?\d+([.,]\d+)?$/.test(cleaned) ? cleaned : null;
  }
  if (field.type === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? val : null;
  }
  if (field.type === "tel") {
    const digits = val.replace(/\D/g, "").length;
    return /^\+?[\d\s().\-]+$/.test(val) && digits >= 5 && digits <= 15 ? val : null;
  }
  if (field.type === "date") {
    return /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null;
  }
  return val;
}

function formatResidenceStatus(status: string | null, isArabic: boolean): string | null {
  if (!status) return null;
  if (status === "INSIDE_SAKAN") return isArabic ? "داخل السكن" : "Inside Dormitory";
  if (status === "OUTSIDE_SAKAN") return isArabic ? "خارج السكن" : "Outside Dormitory";
  return status;
}

function resolveByProfileKey(
  key: ProfileFieldKey,
  field: FormField,
  profile: StudentPrefillProfile,
  isArabicLabel: boolean,
): string | null {
  switch (key) {
    case "full_name":
      return fitFieldType(field, profile.name);
    case "arabic_name":
      return fitFieldType(field, profile.arabicName);
    case "email":
      return fitFieldType(field, profile.email);
    case "phone":
      return fitFieldType(field, profile.phone);
    case "nationality":
      return fitFieldType(field, profile.nationality);
    case "program":
      return fitFieldType(
        field,
        isArabicLabel ? profile.programAr || profile.program : profile.program || profile.programAr,
      );
    case "academic_year":
      return fitFieldType(field, profile.academicYear);
    case "room_number":
      return fitFieldType(field, profile.room);
    case "residence_status":
      return fitFieldType(field, formatResidenceStatus(profile.residenceStatus, isArabicLabel));
    case "address":
      return fitFieldType(field, profile.address);
    case "arrival_date":
      return fitFieldType(field, profile.arrivalDate);
    case "passport_number":
      return fitFieldType(field, profile.passportNumber);
    case "passport_expiry":
      return fitFieldType(field, profile.passportExpiry);
    case "passport_file":
      return fitFieldType(field, profile.passportFileId);
    case "iqomah_number":
      return fitFieldType(field, profile.iqomahNumber);
    case "iqomah_expiry":
      return fitFieldType(field, profile.iqomahExpiry);
    case "iqomah_file":
      return fitFieldType(field, profile.iqomahFileId);
  }
}

/**
 * Resolves a value from a signed-in student's profile for a form field.
 * 1. Explicit schema binding (`field.profileKey`) takes priority.
 * 2. Exact-label fallback preserves backwards compatibility for existing forms.
 */
export function resolveProfileValueForField(
  field: FormField,
  profile: StudentPrefillProfile | null | undefined,
): string | null {
  if (!profile) return null;
  const isArabicLabel = ARABIC_CHAR_RE.test(field.label);

  if (field.profileKey) {
    return resolveByProfileKey(field.profileKey, field, profile, isArabicLabel);
  }

  const norm = normalizeLabel(field.label);
  if (!norm) return null;
  if (EXCLUDED_KEYWORDS.some((kw) => norm.includes(kw))) return null;

  if (EXACT_ENGLISH_NAME.has(norm)) return fitFieldType(field, profile.name);
  if (EXACT_ARABIC_NAME.has(norm)) return fitFieldType(field, profile.arabicName);
  if (EXACT_NAME.has(norm)) {
    return fitFieldType(
      field,
      isArabicLabel ? profile.arabicName || profile.name : profile.name || profile.arabicName,
    );
  }
  if (EXACT_UNIVERSITY_ID.has(norm)) {
    const formatted =
      field.type === "number"
        ? profile.universityId
        : (formatUniversityId(profile.universityId) ?? profile.universityId);
    return fitFieldType(field, formatted);
  }
  if (EXACT_EMAIL.has(norm)) return fitFieldType(field, profile.email);
  if (EXACT_PHONE.has(norm)) return fitFieldType(field, profile.phone);
  if (EXACT_ROOM.has(norm)) return fitFieldType(field, profile.room);
  if (EXACT_NATIONALITY.has(norm)) return fitFieldType(field, profile.nationality);
  if (EXACT_PROGRAM.has(norm)) {
    return fitFieldType(
      field,
      isArabicLabel ? profile.programAr || profile.program : profile.program || profile.programAr,
    );
  }
  if (EXACT_ACADEMIC_YEAR.has(norm)) return fitFieldType(field, profile.academicYear);
  if (EXACT_PASSPORT_NUMBER.has(norm)) return fitFieldType(field, profile.passportNumber);
  if (EXACT_IQOMAH_NUMBER.has(norm)) return fitFieldType(field, profile.iqomahNumber);

  return null;
}

/** Computes a map of { [fieldId]: lockedProfileValue } for all auto-fillable fields. */
export function resolveLockedProfileAnswers(
  fields: FormField[],
  profile: StudentPrefillProfile | null | undefined,
): Record<string, string> {
  if (!profile) return {};
  const locked: Record<string, string> = {};
  for (const field of fields) {
    const val = resolveProfileValueForField(field, profile);
    if (val !== null) {
      locked[field.id] = val;
    }
  }
  return locked;
}
