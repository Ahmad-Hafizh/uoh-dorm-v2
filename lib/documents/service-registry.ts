import { z } from "zod";

// ─── Categories & Eligibility ───────────────────────────────────────────────

export type ServiceCategory =
  | "TRAVEL"
  | "FINANCIAL"
  | "IMMIGRATION"
  | "ACADEMIC"
  | "GENERAL";

export interface ServiceCategoryMeta {
  key: ServiceCategory;
  i18nKey: string;
  sortOrder: number;
}

export const SERVICE_CATEGORIES: readonly ServiceCategoryMeta[] = [
  { key: "TRAVEL", i18nKey: "doc_category_travel", sortOrder: 10 },
  { key: "FINANCIAL", i18nKey: "doc_category_financial", sortOrder: 20 },
  { key: "IMMIGRATION", i18nKey: "doc_category_immigration", sortOrder: 30 },
  { key: "ACADEMIC", i18nKey: "doc_category_academic", sortOrder: 40 },
  { key: "GENERAL", i18nKey: "doc_category_general", sortOrder: 50 },
] as const;

export type ServiceEligibility = "ALL" | "IQOMAH_ONLY" | "VISITOR_ONLY";

export interface ServiceMeta {
  code: string;
  legacyCode: string;
  category: ServiceCategory;
  sortOrder: number;
  nameEn: string;
  nameAr: string;
  eligibility: ServiceEligibility;
  requiresIdentityVaultDocs: boolean;
  usesIbanVault: boolean;
  allowMultiple: boolean;
  savesToVault: boolean;
  hideWhenExpired: boolean;
  requiresAttachment: boolean;
  requiresResultFile: boolean;
}

// ─── Official Constants ─────────────────────────────────────────────────────

export interface SaudiUniversityOption {
  code: string;
  nameEn: string;
  nameAr: string;
}

/**
 * Official Saudi public universities (excluding University of Ha'il) + OTHER.
 */
export const SAUDI_PUBLIC_UNIVERSITIES: readonly SaudiUniversityOption[] = [
  { code: "KSU", nameEn: "King Saud University", nameAr: "جامعة الملك سعود" },
  {
    code: "IMSIU",
    nameEn: "Imam Mohammad Ibn Saud Islamic University",
    nameAr: "جامعة الإمام محمد بن سعود الإسلامية",
  },
  {
    code: "IU",
    nameEn: "Islamic University of Madinah",
    nameAr: "الجامعة الإسلامية بالمدينة المنورة",
  },
  { code: "KAU", nameEn: "King Abdulaziz University", nameAr: "جامعة الملك عبدالعزيز" },
  {
    code: "KFUPM",
    nameEn: "King Fahd University of Petroleum and Minerals",
    nameAr: "جامعة الملك فهد للبترول والمعادن",
  },
  { code: "UQU", nameEn: "Umm Al-Qura University", nameAr: "جامعة أم القرى" },
  { code: "KFU", nameEn: "King Faisal University", nameAr: "جامعة الملك فيصل" },
  { code: "KKU", nameEn: "King Khalid University", nameAr: "جامعة الملك خالد" },
  { code: "QU", nameEn: "Qassim University", nameAr: "جامعة القصيم" },
  { code: "TAIBAHU", nameEn: "Taibah University", nameAr: "جامعة طيبة" },
  { code: "TU", nameEn: "Taif University", nameAr: "جامعة الطائف" },
  { code: "JAZANU", nameEn: "Jazan University", nameAr: "جامعة جازان" },
  { code: "JU", nameEn: "Jouf University", nameAr: "جامعة الجوف" },
  { code: "UT", nameEn: "University of Tabuk", nameAr: "جامعة تبوك" },
  { code: "BU", nameEn: "Al-Baha University", nameAr: "جامعة الباحة" },
  { code: "NU", nameEn: "Najran University", nameAr: "جامعة نجران" },
  { code: "NBU", nameEn: "Northern Border University", nameAr: "جامعة الحدود الشمالية" },
  { code: "SU", nameEn: "Shaqra University", nameAr: "جامعة شقراء" },
  { code: "MU", nameEn: "Majmaah University", nameAr: "جامعة المجمعة" },
  {
    code: "PSAU",
    nameEn: "Prince Sattam bin Abdulaziz University",
    nameAr: "جامعة الأمير سطام بن عبدالعزيز",
  },
  {
    code: "IAU",
    nameEn: "Imam Abdulrahman Bin Faisal University",
    nameAr: "جامعة الإمام عبدالرحمن بن فيصل",
  },
  { code: "UB", nameEn: "University of Bisha", nameAr: "جامعة بيشة" },
  { code: "UHB", nameEn: "University of Hafr Al-Batin", nameAr: "جامعة حفر الباطن" },
  { code: "UJ", nameEn: "University of Jeddah", nameAr: "جامعة جدة" },
  {
    code: "PNU",
    nameEn: "Princess Nourah bint Abdulrahman University",
    nameAr: "جامعة الأميرة نورة بنت عبدالرحمن",
  },
  {
    code: "KSAUHS",
    nameEn: "King Saud bin Abdulaziz University for Health Sciences",
    nameAr: "جامعة الملك سعود بن عبدالعزيز للعلوم الصحية",
  },
  { code: "SEU", nameEn: "Saudi Electronic University", nameAr: "الجامعة السعودية الإلكترونية" },
  { code: "OTHER", nameEn: "Other University", nameAr: "جامعة أخرى" },
] as const;

export const FINAL_EXIT_PLEDGE_TEXT_AR =
  "أتعهد أنا الطالب المذكور اسمي أعلاه بأني استلمت كامل مستحقاتي من الجامعة وكذلك أنني أخرج في الوقت المحدد.";

export const SAUDI_IBAN_REGEX = /^SA\d{22}$/;

export function normalizeSaudiIban(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

// ─── 19-Service Registry & Legacy Aliases ───────────────────────────────────

const REGISTRY_LIST: readonly ServiceMeta[] = [
  // TRAVEL (10-19)
  {
    code: "RETURN_TICKET",
    legacyCode: "return_ticket",
    category: "TRAVEL",
    sortOrder: 10,
    nameEn: "Round-Trip Flight Ticket",
    nameAr: "تذكرة سفر ذهاب وعودة",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "ONE_WAY_TICKET",
    legacyCode: "one_way_ticket",
    category: "TRAVEL",
    sortOrder: 11,
    nameEn: "One-Way Flight Ticket",
    nameAr: "تذكرة سفر ذهاب فقط",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "TICKET_REIMBURSEMENT",
    legacyCode: "ticket_reimbursement",
    category: "TRAVEL",
    sortOrder: 12,
    nameEn: "Flight Ticket Reimbursement",
    nameAr: "تعويض عن تذكرة سفر",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: true,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },

  // FINANCIAL (20-29)
  {
    code: "ARRIVAL_ALLOWANCE",
    legacyCode: "arrival_allowance",
    category: "FINANCIAL",
    sortOrder: 20,
    nameEn: "Arrival Allowance",
    nameAr: "صرف بدل قدوم",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: true,
    allowMultiple: false,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },
  {
    code: "GRADUATION_ALLOWANCE",
    legacyCode: "graduation_allowance",
    category: "FINANCIAL",
    sortOrder: 21,
    nameEn: "Graduation Allowance",
    nameAr: "صرف بدل تخرج",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: true,
    allowMultiple: false,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },
  {
    code: "STIPEND_DISBURSEMENT",
    legacyCode: "stipend_disbursement",
    category: "FINANCIAL",
    sortOrder: 22,
    nameEn: "Stipend Disbursement",
    nameAr: "صرف مكافأة دراسية",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: true,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
  {
    code: "STUDENT_AID",
    legacyCode: "student_aid",
    category: "FINANCIAL",
    sortOrder: 23,
    nameEn: "Student Financial Aid",
    nameAr: "طلب إعانة طلابية",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: true,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },

  // IMMIGRATION (30-39)
  {
    code: "RESIDENCY",
    legacyCode: "iqomah_renewal",
    category: "IMMIGRATION",
    sortOrder: 30,
    nameEn: "Iqama Renewal",
    nameAr: "طلب تجديد الإقامة",
    eligibility: "IQOMAH_ONLY",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
  {
    code: "EXIT_REENTRY_VISA",
    legacyCode: "exit_reentry_visa",
    category: "IMMIGRATION",
    sortOrder: 31,
    nameEn: "Exit & Re-entry Visa",
    nameAr: "طلب تأشيرة خروج وعودة",
    eligibility: "IQOMAH_ONLY",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "FINAL_EXIT_VISA",
    legacyCode: "final_exit_visa",
    category: "IMMIGRATION",
    sortOrder: 32,
    nameEn: "Final Exit Visa",
    nameAr: "تأشيرة خروج نهائي",
    eligibility: "IQOMAH_ONLY",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "VISITOR_ID_RENEWAL",
    legacyCode: "visitor_id_renewal",
    category: "IMMIGRATION",
    sortOrder: 33,
    nameEn: "Visitor ID Renewal",
    nameAr: "طلب تجديد هوية الزائر",
    eligibility: "VISITOR_ONLY",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },

  // ACADEMIC (40-49)
  {
    code: "SEMESTER_DEFERRAL",
    legacyCode: "semester_deferral",
    category: "ACADEMIC",
    sortOrder: 40,
    nameEn: "Semester Deferral",
    nameAr: "تأجيل الفصل الدراسي",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
  {
    code: "SEMESTER_WITHDRAWAL",
    legacyCode: "semester_withdrawal",
    category: "ACADEMIC",
    sortOrder: 41,
    nameEn: "Semester Withdrawal",
    nameAr: "الإنسحاب من الفصل الدراسي",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
  {
    code: "EXTERNAL_UNIVERSITY_TRANSFER",
    legacyCode: "external_university_transfer",
    category: "ACADEMIC",
    sortOrder: 42,
    nameEn: "External University Transfer",
    nameAr: "تحويل جامعة (خارجي)",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
  {
    code: "INTERNAL_MAJOR_TRANSFER",
    legacyCode: "internal_major_transfer",
    category: "ACADEMIC",
    sortOrder: 43,
    nameEn: "Internal Major Transfer",
    nameAr: "تحويل تخصص (داخلي)",
    eligibility: "ALL",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },

  // GENERAL (50-59)
  {
    code: "CAR_PURCHASE_LETTER",
    legacyCode: "car_purchase_letter",
    category: "GENERAL",
    sortOrder: 50,
    nameEn: "Car Purchase Authorization",
    nameAr: "طلبات شراء السيارات",
    eligibility: "VISITOR_ONLY",
    requiresIdentityVaultDocs: true,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "PASSPORT",
    legacyCode: "update_passport",
    category: "GENERAL",
    sortOrder: 51,
    nameEn: "Passport",
    nameAr: "جواز السفر",
    eligibility: "ALL",
    requiresIdentityVaultDocs: false,
    usesIbanVault: false,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    requiresAttachment: true,
    requiresResultFile: false,
  },
  {
    code: "LETTER_OF_ENROLLMENT",
    legacyCode: "letter_of_enrollment",
    category: "GENERAL",
    sortOrder: 52,
    nameEn: "Letter of Enrollment",
    nameAr: "خطاب قيد",
    eligibility: "ALL",
    requiresIdentityVaultDocs: false,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    requiresAttachment: false,
    requiresResultFile: true,
  },
  {
    code: "OTHER",
    legacyCode: "other",
    category: "GENERAL",
    sortOrder: 59,
    nameEn: "Other Document Request",
    nameAr: "طلب مستند آخر",
    eligibility: "ALL",
    requiresIdentityVaultDocs: false,
    usesIbanVault: false,
    allowMultiple: true,
    savesToVault: false,
    hideWhenExpired: false,
    requiresAttachment: false,
    requiresResultFile: false,
  },
] as const;

export const SERVICE_REGISTRY: Record<string, ServiceMeta> = Object.fromEntries(
  REGISTRY_LIST.map((item) => [item.code, item]),
);

const LEGACY_TO_CANONICAL: Record<string, string> = {
  iqomah_renewal: "RESIDENCY",
  update_passport: "PASSPORT",
  exit_reentry_visa: "EXIT_REENTRY_VISA",
  return_ticket: "RETURN_TICKET",
  letter_of_enrollment: "LETTER_OF_ENROLLMENT",
  other: "OTHER",
  ...Object.fromEntries(REGISTRY_LIST.map((item) => [item.legacyCode, item.code])),
};

export function toCatalogServiceCode(codeOrLegacy: string): string {
  const trimmed = codeOrLegacy.trim();
  const lower = trimmed.toLowerCase();
  if (LEGACY_TO_CANONICAL[lower]) return LEGACY_TO_CANONICAL[lower];
  const upper = trimmed.toUpperCase();
  if (SERVICE_REGISTRY[upper]) return upper;
  return upper;
}

export function getServiceMeta(codeOrLegacy: string): ServiceMeta | undefined {
  const canonical = toCatalogServiceCode(codeOrLegacy);
  return SERVICE_REGISTRY[canonical];
}

// ─── Dynamic Data Validation (Zod v4) ───────────────────────────────────────

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(val: string): boolean {
  if (!ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoCalendarDate, "Must be a valid date in YYYY-MM-DD format");

const optIsoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoCalendarDate, "Must be a valid date in YYYY-MM-DD format")
  .nullish()
  .or(z.literal("").transform(() => null));

const fileIdSchema = z.string().trim().min(1, "File is required").max(128);
const optFileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .nullish()
  .or(z.literal("").transform(() => null));

const saudiIbanSchema = z
  .string()
  .trim()
  .transform((v) => normalizeSaudiIban(v))
  .refine(
    (v) => SAUDI_IBAN_REGEX.test(v),
    "Invalid Saudi IBAN (must start with SA followed by 22 digits)",
  );

const iataCodeSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => /^[A-Z]{3}$/.test(v), "Airport code must be a 3-letter IATA code");

const returnTicketSchema = z
  .object({
    destination_country: z.string().trim().min(1, "Destination country is required").max(120),
    destination_airport_code: iataCodeSchema,
    itinerary: z.string().trim().min(1, "Itinerary is required").max(500),
    departure_date: isoDateSchema,
    return_date: isoDateSchema,
    origin: z.string().trim().max(120).nullish(),
    destination: z.string().trim().max(120).nullish(),
    trip_type: z.enum(["one_way", "round_trip"]).nullish(),
  })
  .refine((d) => d.return_date > d.departure_date, {
    message: "Return date must be after departure date",
    path: ["return_date"],
  });

const oneWayTicketSchema = z.object({
  destination_country: z.string().trim().min(1, "Destination country is required").max(120),
  destination_airport_code: iataCodeSchema,
  itinerary: z.string().trim().min(1, "Itinerary is required").max(500),
  departure_date: isoDateSchema,
});

const ticketReimbursementSchema = z.object({
  travel_date: isoDateSchema,
  paid_amount: z.coerce.number().finite().positive("Paid amount must be greater than 0"),
  paid_currency: z
    .string()
    .trim()
    .min(2, "Currency is required")
    .max(10)
    .transform((v) => v.toUpperCase()),
  sar_amount: z.coerce.number().finite().positive("SAR amount must be greater than 0"),
  iban: saudiIbanSchema,
  ticket_file_id: fileIdSchema,
  iban_file_id: fileIdSchema,
  save_iban_to_vault: z.boolean().optional(),
});

const arrivalAllowanceSchema = z.object({
  iban: saudiIbanSchema,
  iban_file_id: fileIdSchema,
  save_iban_to_vault: z.boolean().optional(),
});

const graduationAllowanceSchema = z.object({
  graduation_certificate_file_id: fileIdSchema,
  iban: saudiIbanSchema,
  iban_file_id: fileIdSchema,
  save_iban_to_vault: z.boolean().optional(),
});

export interface UohCollegeOption {
  nameEn: string;
  nameAr: string;
}

/** Major colleges at University of Ha'il for quick-select in Stipend QMS forms (free text also allowed). */
export const UOH_COLLEGES: readonly UohCollegeOption[] = [
  { nameEn: "College of Sharia and Law", nameAr: "كلية الشريعة والقانون" },
  { nameEn: "College of Arts", nameAr: "كلية الآداب" },
  { nameEn: "College of Education", nameAr: "كلية التربية" },
  { nameEn: "College of Sciences", nameAr: "كلية العلوم" },
  { nameEn: "College of Engineering", nameAr: "كلية الهندسة" },
  { nameEn: "College of Computer Science and Engineering", nameAr: "كلية علوم وهندسة الحاسب الآلي" },
  { nameEn: "College of Business Administration", nameAr: "كلية إدارة الأعمال" },
  { nameEn: "College of Medicine", nameAr: "كلية الطب" },
  { nameEn: "College of Dentistry", nameAr: "كلية طب الأسنان" },
  { nameEn: "College of Pharmacy", nameAr: "كلية الصيدلة" },
  { nameEn: "College of Applied Medical Sciences", nameAr: "كلية العلوم الطبية التطبيقية" },
  { nameEn: "College of Nursing", nameAr: "كلية التمريض" },
  { nameEn: "College of Public Health and Health Informatics", nameAr: "كلية الصحة العامة والمعلوماتية الصحية" },
  { nameEn: "Applied College", nameAr: "الكلية التطبيقية" },
  { nameEn: "Arabic Language Institute for Non-Native Speakers", nameAr: "معهد اللغة العربية لغير الناطقين بها" },
] as const;

export interface StipendPetitionDraftParams {
  stipendReason?: "NEW_STUDENT_MONTHLY" | "BACKPAY_MULTI_MONTH" | string | null;
  studentName?: string | null;
  universityId?: string | null;
  college?: string | null;
  major?: string | null;
  lastStipendReceived?: string | null;
  requestReason?: string | null;
}

/**
 * Generates an editable, polite official Arabic petition draft (`نص المعروض`)
 * tailored to University of Ha'il Deanship of Admission & Registration (HU-QMS-F-15/30).
 */
export function buildDefaultStipendPetitionAr(params: StipendPetitionDraftParams = {}): string {
  const name = params.studentName?.trim() || "....................";
  const uid = params.universityId?.trim() || "............";
  const college = params.college?.trim();
  const major = params.major?.trim();
  const affiliation = [college, major].filter(Boolean).join(" - ");
  const affiliationClause = affiliation ? `، المنتسب إلى (${affiliation})` : "";

  if (params.stipendReason === "BACKPAY_MULTI_MONTH") {
    const lastClause = params.lastStipendReceived?.trim()
      ? `، علماً بأن آخر مكافأة تم استلامها كانت في (${params.lastStipendReceived.trim()})`
      : "";
    const reasonClause = params.requestReason?.trim()
      ? `\n\nتفاصيل الطلب: ${params.requestReason.trim()}`
      : "";
    return (
      `سعادة مدير إدارة المكافآت الطلابية بجامعة حائل المحترم،\n` +
      `السلام عليكم ورحمة الله وبركاته،\n\n` +
      `أتقدم إلى سعادتكم أنا الطالب/ ${name}، صاحب الرقم الأكاديمي (${uid})${affiliationClause}، بطلب صرف المكافآت الدراسية المتأخرة المستحقة لي${lastClause}.${reasonClause}\n\n` +
      `آمل من سعادتكم التكرم بالنظر في طلبي والتوجيه بما يلزم لصرف المستحقات، ولكم جزيل الشكر والتقدير.`
    );
  }

  return (
    `سعادة مدير إدارة المكافآت الطلابية بجامعة حائل المحترم،\n` +
    `السلام عليكم ورحمة الله وبركاته،\n\n` +
    `أتقدم إلى سعادتكم أنا الطالب المستجد/ ${name}، صاحب الرقم الأكاديمي (${uid})${affiliationClause}، بطلب اعتماد وصرف المكافأة الدراسية الشهرية المستحقة لي حسب الأنظمة واللوائح المعمول بها في الجامعة.\n\n` +
    `آمل من سعادتكم التكرم بالنظر في طلبي والتوجيه بما يلزم، ولكم جزيل الشكر والتقدير.`
  );
}

const optionalSaudiIbanSchema = z
  .string()
  .trim()
  .nullish()
  .transform((v) => {
    if (!v) return undefined;
    const normalized = normalizeSaudiIban(v);
    return normalized || undefined;
  })
  .refine((v) => v === undefined || SAUDI_IBAN_REGEX.test(v), {
    message: "IBAN must start with SA followed by 22 digits",
  });

const stipendDisbursementSchema = z
  .object({
    stipend_reason: z.enum(["NEW_STUDENT_MONTHLY", "BACKPAY_MULTI_MONTH"]),
    college: z.string().trim().min(1, "College is required").max(120),
    major: z.string().trim().min(1, "Major is required").max(120),
    last_stipend_received: z.string().trim().max(120).nullish(),
    request_reason: z.string().trim().max(2000).nullish(),
    petition_text: z.string().trim().max(3000).nullish(),
    iban: optionalSaudiIbanSchema,
    iban_file_id: optFileIdSchema,
    save_iban_to_vault: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.stipend_reason === "BACKPAY_MULTI_MONTH") {
      if (!d.last_stipend_received?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["last_stipend_received"],
          message: "Last stipend received date/month is required",
        });
      }
      if (!d.request_reason?.trim() || d.request_reason.trim().length < 10) {
        ctx.addIssue({
          code: "custom",
          path: ["request_reason"],
          message: "Request reason must be at least 10 characters",
        });
      }
    } else if (d.stipend_reason === "NEW_STUDENT_MONTHLY") {
      if (!d.petition_text?.trim() || d.petition_text.trim().length < 10) {
        ctx.addIssue({
          code: "custom",
          path: ["petition_text"],
          message: "Petition text must be at least 10 characters",
        });
      }
    }
  })
  .transform((d) => ({
    stipend_reason: d.stipend_reason,
    college: d.college.trim(),
    major: d.major.trim(),
    ...(d.last_stipend_received?.trim()
      ? { last_stipend_received: d.last_stipend_received.trim() }
      : {}),
    ...(d.request_reason?.trim() ? { request_reason: d.request_reason.trim() } : {}),
    ...(d.petition_text?.trim() ? { petition_text: d.petition_text.trim() } : {}),
    ...(d.iban ? { iban: d.iban } : {}),
    ...(d.iban_file_id ? { iban_file_id: d.iban_file_id } : {}),
    ...(d.save_iban_to_vault !== undefined ? { save_iban_to_vault: d.save_iban_to_vault } : {}),
  }));

const studentAidSchema = z.object({
  aid_reason: z.string().trim().min(5, "Must be at least 5 characters").max(2000),
  iban: saudiIbanSchema,
  iban_file_id: fileIdSchema,
  save_iban_to_vault: z.boolean().optional(),
});

const residencySchema = z.object({
  current_expiry_date: isoDateSchema,
});

const exitReentryVisaSchema = z
  .object({
    exit_date: optIsoDateSchema,
    return_date: optIsoDateSchema,
    duration_days: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z
        .number()
        .int("Duration days must be a whole number")
        .min(1, "Duration must be at least 1 day")
        .max(90, "Duration cannot exceed 90 days")
        .optional(),
    ),
    visa_validity_type: z.enum(["return_before", "duration_days"]).nullish(),
    return_to_ksa_before: optIsoDateSchema,
    resident_id_expiry: z.string().trim().max(40).nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.exit_date && d.return_date && d.return_date <= d.exit_date) {
      ctx.addIssue({
        code: "custom",
        path: ["return_date"],
        message: "Return date must be after exit date",
      });
    }
    const hasDates = Boolean(d.exit_date && d.return_date);
    const hasReturnBefore = Boolean(d.return_to_ksa_before);
    const hasDuration = d.duration_days != null;
    if (!hasDates && !hasReturnBefore && !hasDuration) {
      ctx.addIssue({
        code: "custom",
        path: ["exit_date"],
        message: "Provide exit & return dates, return_to_ksa_before, or duration_days",
      });
    }
  });

const finalExitVisaSchema = z.object({
  pledge_accepted: z.literal(true, {
    message: "You must accept the final exit pledge",
  }),
});

const visitorIdRenewalSchema = z.object({
  current_expiry_date: isoDateSchema,
  educational_visa_file_ids: z
    .array(fileIdSchema)
    .min(1, "At least 1 educational visa file is required")
    .max(5, "At most 5 educational visa files are allowed"),
});

const semesterRequestSchema = z.object({
  semester: z.enum(["FIRST", "SECOND", "BOTH"]),
  reason: z.string().trim().min(5, "Reason must be at least 5 characters").max(2000),
});

const externalUniversityTransferSchema = z
  .object({
    target_university: z.string().trim().min(1, "Target university is required").max(120),
    target_university_other: z.string().trim().max(200).nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.target_university === "OTHER" && !d.target_university_other?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["target_university_other"],
        message: "Please specify the university name",
      });
    }
  })
  .transform((d) => ({
    target_university: d.target_university,
    target_university_other:
      d.target_university === "OTHER" ? (d.target_university_other?.trim() ?? null) : null,
  }));

const internalMajorTransferSchema = z
  .object({
    current_major: z.string().trim().min(1, "Current major is required").max(160),
    target_major: z.string().trim().min(1, "Target major is required").max(160),
  })
  .refine(
    (d) => d.target_major.trim().toLowerCase() !== d.current_major.trim().toLowerCase(),
    {
      message: "Target major must be different from current major",
      path: ["target_major"],
    },
  );

const carPurchaseLetterSchema = z
  .object({
    has_international_license: z.boolean(),
    international_license_file_id: optFileIdSchema,
  })
  .transform((d) => ({
    has_international_license: d.has_international_license,
    ...(d.has_international_license && d.international_license_file_id
      ? { international_license_file_id: d.international_license_file_id }
      : {}),
  }));

const passportUpdateSchema = z.object({
  new_passport_number: z.string().trim().min(1, "Passport number is required").max(64),
  date_of_issue: isoDateSchema,
  date_of_expiry: isoDateSchema,
  issuing_office: z.string().trim().min(1, "Issuing office is required").max(120),
  passport_file: optFileIdSchema,
  passport_file_id: optFileIdSchema,
});

const letterOfEnrollmentSchema = z
  .object({
    addressed_to: z.string().trim().min(1, "Addressed to is required").max(120),
    addressed_to_other: z.string().trim().max(200).nullish(),
    letter_language: z.enum(["ar", "en", "both"]).default("ar"),
    delivery_method: z.enum(["softcopy", "hardcopy"]).default("softcopy"),
    purpose: z.string().trim().max(500).nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.addressed_to.toLowerCase() === "other" && !d.addressed_to_other?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["addressed_to_other"],
        message: "Please specify the institution name",
      });
    }
  });

const otherRequestSchema = z
  .object({
    purpose: z.string().trim().max(500).nullish(),
  })
  .catchall(z.unknown())
  .refine((v) => Object.keys(v).length <= 30, "Too many fields in dynamic_data");

const CUSTOM_FALLBACK_SCHEMA = z
  .record(z.string().max(64), z.unknown())
  .refine((v) => Object.keys(v).length <= 30, "Too many fields in dynamic_data");

const SERVICE_SCHEMAS: Record<string, z.ZodType<Record<string, unknown>>> = {
  RETURN_TICKET: returnTicketSchema,
  ONE_WAY_TICKET: oneWayTicketSchema,
  TICKET_REIMBURSEMENT: ticketReimbursementSchema,
  ARRIVAL_ALLOWANCE: arrivalAllowanceSchema,
  GRADUATION_ALLOWANCE: graduationAllowanceSchema,
  STIPEND_DISBURSEMENT: stipendDisbursementSchema,
  STUDENT_AID: studentAidSchema,
  RESIDENCY: residencySchema,
  EXIT_REENTRY_VISA: exitReentryVisaSchema,
  FINAL_EXIT_VISA: finalExitVisaSchema,
  VISITOR_ID_RENEWAL: visitorIdRenewalSchema,
  SEMESTER_DEFERRAL: semesterRequestSchema,
  SEMESTER_WITHDRAWAL: semesterRequestSchema,
  EXTERNAL_UNIVERSITY_TRANSFER: externalUniversityTransferSchema,
  INTERNAL_MAJOR_TRANSFER: internalMajorTransferSchema,
  CAR_PURCHASE_LETTER: carPurchaseLetterSchema,
  PASSPORT: passportUpdateSchema,
  LETTER_OF_ENROLLMENT: letterOfEnrollmentSchema,
  OTHER: otherRequestSchema,
};

/**
 * Validates and normalizes `dynamic_data` for a given service code (canonical or legacy).
 * Throws `z.ZodError` on validation failure.
 */
export function validateServiceDynamicData(
  code: string,
  raw: unknown,
): Record<string, unknown> {
  const canonical = toCatalogServiceCode(code);
  const input =
    raw != null && typeof raw === "object" && !Array.isArray(raw)
      ? raw
      : {};
  const schema = SERVICE_SCHEMAS[canonical] ?? CUSTOM_FALLBACK_SCHEMA;
  return schema.parse(input);
}

// ─── Dynamic File ID Extraction ─────────────────────────────────────────────

const SINGLE_FILE_KEYS = new Set([
  "passport_file",
  "passport_file_id",
  "ticket_file_id",
  "iban_file_id",
  "graduation_certificate_file_id",
  "international_license_file_id",
]);

const ARRAY_FILE_KEYS = new Set(["educational_visa_file_ids"]);

/**
 * Extracts and deduplicates all FileRecord IDs referenced inside a dynamicData JSON object.
 */
export function extractDynamicFileIds(
  dynamicData: Record<string, unknown> | null | undefined,
): string[] {
  if (!dynamicData || typeof dynamicData !== "object" || Array.isArray(dynamicData)) {
    return [];
  }
  const ids = new Set<string>();

  for (const [key, value] of Object.entries(dynamicData)) {
    if (
      (SINGLE_FILE_KEYS.has(key) || key.endsWith("_file_id")) &&
      typeof value === "string" &&
      value.trim()
    ) {
      ids.add(value.trim());
    } else if (
      (ARRAY_FILE_KEYS.has(key) || key.endsWith("_file_ids")) &&
      Array.isArray(value)
    ) {
      for (const item of value) {
        if (typeof item === "string" && item.trim()) {
          ids.add(item.trim());
        }
      }
    }
  }

  return [...ids];
}

// ─── Export & Summary Formatting ────────────────────────────────────────────

const INTERNAL_OR_FILE_KEYS = new Set([
  "passport_file",
  "passport_file_id",
  "ticket_file_id",
  "iban_file_id",
  "graduation_certificate_file_id",
  "international_license_file_id",
  "educational_visa_file_ids",
  "save_iban_to_vault",
]);

interface BilingualLabel {
  en: string;
  ar: string;
}

const FIELD_LABELS: Record<string, BilingualLabel> = {
  destination_country: { en: "Destination Country", ar: "دولة الوجهة" },
  destination_airport_code: { en: "Airport Code", ar: "رمز المطار" },
  itinerary: { en: "Itinerary", ar: "خط السير" },
  departure_date: { en: "Departure Date", ar: "تاريخ المغادرة" },
  return_date: { en: "Return Date", ar: "تاريخ العودة" },
  origin: { en: "Origin", ar: "نقطة الانطلاق" },
  destination: { en: "Destination", ar: "الوجهة" },
  trip_type: { en: "Trip Type", ar: "نوع الرحلة" },
  travel_date: { en: "Travel Date", ar: "تاريخ السفر" },
  paid_amount: { en: "Paid Amount", ar: "المبلغ المدفوع" },
  paid_currency: { en: "Currency", ar: "العملة" },
  sar_amount: { en: "Amount (SAR)", ar: "المبلغ (ريال)" },
  iban: { en: "IBAN", ar: "الآيبان" },
  stipend_reason: { en: "Stipend Reason", ar: "سبب المكافأة" },
  college: { en: "College", ar: "الكلية" },
  major: { en: "Major", ar: "التخصص" },
  last_stipend_received: { en: "Last Stipend Received", ar: "آخر مكافأة تم استلامها" },
  request_reason: { en: "Request Reason", ar: "أسباب الطلب" },
  petition_text: { en: "Petition Text", ar: "نص المعروض" },
  aid_reason: { en: "Aid Reason", ar: "سبب الإعانة" },
  current_expiry_date: { en: "Current Expiry Date", ar: "تاريخ الانتهاء الحالي" },
  exit_date: { en: "Exit Date", ar: "تاريخ الخروج" },
  duration_days: { en: "Duration (Days)", ar: "المدة (أيام)" },
  visa_validity_type: { en: "Validity Type", ar: "نوع الصلاحية" },
  return_to_ksa_before: { en: "Return Before", ar: "العودة قبل" },
  resident_id_expiry: { en: "Iqama Expiry", ar: "انتهاء الإقامة" },
  pledge_accepted: { en: "Pledge Accepted", ar: "الموافقة على التعهد" },
  semester: { en: "Semester", ar: "الفصل الدراسي" },
  reason: { en: "Reason", ar: "السبب" },
  target_university: { en: "Target University", ar: "الجامعة المحول إليها" },
  target_university_other: { en: "Other University", ar: "اسم الجامعة الأخرى" },
  current_major: { en: "Current Major", ar: "التخصص الحالي" },
  target_major: { en: "Target Major", ar: "التخصص المطلوب" },
  has_international_license: { en: "International License", ar: "رخصة دولية" },
  new_passport_number: { en: "New Passport No.", ar: "رقم الجواز الجديد" },
  date_of_issue: { en: "Issue Date", ar: "تاريخ الإصدار" },
  date_of_expiry: { en: "Expiry Date", ar: "تاريخ الانتهاء" },
  issuing_office: { en: "Issuing Office", ar: "جهة الإصدار" },
  addressed_to: { en: "Addressed To", ar: "موجه إلى" },
  addressed_to_other: { en: "Institution", ar: "الجهة" },
  letter_language: { en: "Letter Language", ar: "لغة الخطاب" },
  delivery_method: { en: "Delivery Method", ar: "طريقة الاستلام" },
  purpose: { en: "Purpose", ar: "الغرض" },
};

const UNIVERSITY_BY_CODE = new Map(
  SAUDI_PUBLIC_UNIVERSITIES.map((u) => [u.code, u]),
);

function formatFieldValue(
  key: string,
  val: unknown,
  locale: "en" | "ar",
): string {
  if (val === null || val === undefined || val === "") return "";

  if (typeof val === "boolean") {
    if (locale === "ar") return val ? "نعم" : "لا";
    return val ? "Yes" : "No";
  }

  if (key === "stipend_reason") {
    if (val === "NEW_STUDENT_MONTHLY") {
      return locale === "ar" ? "طالب جديد (صرف شهري)" : "New Student Monthly";
    }
    if (val === "BACKPAY_MULTI_MONTH") {
      return locale === "ar" ? "مكافآت متأخرة (أكثر من شهر)" : "Multi-Month Backpay";
    }
  }

  if (key === "semester") {
    if (val === "FIRST") return locale === "ar" ? "الفصل الأول" : "First Semester";
    if (val === "SECOND") return locale === "ar" ? "الفصل الثاني" : "Second Semester";
    if (val === "BOTH") return locale === "ar" ? "الفصلين الأول والثاني" : "Both Semesters";
  }

  if (key === "trip_type") {
    if (val === "round_trip") return locale === "ar" ? "ذهاب وعودة" : "Round-Trip";
    if (val === "one_way") return locale === "ar" ? "ذهاب فقط" : "One-Way";
  }

  if (key === "letter_language") {
    if (val === "ar") return locale === "ar" ? "العربية" : "Arabic";
    if (val === "en") return locale === "ar" ? "الإنجليزية" : "English";
    if (val === "both") return locale === "ar" ? "العربية والإنجليزية" : "Arabic & English";
  }

  if (key === "delivery_method") {
    if (val === "softcopy") return locale === "ar" ? "نسخة إلكترونية" : "Softcopy";
    if (val === "hardcopy") return locale === "ar" ? "نسخة ورقية" : "Hardcopy";
  }

  if (key === "target_university" && typeof val === "string") {
    const uni = UNIVERSITY_BY_CODE.get(val);
    if (uni) return locale === "ar" ? uni.nameAr : uni.nameEn;
  }

  if (Array.isArray(val)) {
    return val.map((item) => String(item)).join(", ");
  }

  if (typeof val === "object") {
    return JSON.stringify(val);
  }

  return String(val);
}

/**
 * Converts dynamicData into ordered localized label/value rows for detail cards and Excel exports.
 */
export function flattenDynamicDataForExport(
  _code: string,
  dynamicData: Record<string, unknown> | null | undefined,
  locale: "en" | "ar",
): Array<{ key: string; label: string; value: string }> {
  if (!dynamicData || typeof dynamicData !== "object" || Array.isArray(dynamicData)) {
    return [];
  }

  const rows: Array<{ key: string; label: string; value: string }> = [];

  for (const [key, rawVal] of Object.entries(dynamicData)) {
    if (INTERNAL_OR_FILE_KEYS.has(key) || key.endsWith("_file_id") || key.endsWith("_file_ids")) {
      continue;
    }
    const formatted = formatFieldValue(key, rawVal, locale);
    if (!formatted) continue;

    const labelDef = FIELD_LABELS[key];
    const label = labelDef
      ? locale === "ar"
        ? labelDef.ar
        : labelDef.en
      : key.replace(/_/g, " ");

    rows.push({ key, label, value: formatted });
  }

  return rows;
}

/**
 * Formats a concise single-line localized summary of a request's dynamicData.
 */
export function formatDynamicDataSummary(
  code: string,
  dynamicData: Record<string, unknown> | null | undefined,
  locale: "en" | "ar",
): string {
  const entries = flattenDynamicDataForExport(code, dynamicData, locale);
  return entries.map((e) => `${e.label}: ${e.value}`).join(" · ");
}
