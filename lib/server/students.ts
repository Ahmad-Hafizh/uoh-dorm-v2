import { z } from "zod";
import type {
  DocumentType,
  Prisma,
  Program,
  Student,
  StudentDocument,
  User,
} from "@/prisma/generated/prisma/client";

export type CoreDocumentCode =
  | "PASSPORT"
  | "RESIDENCY"
  | "PHOTO"
  | "HIGH_SCHOOL_CERTIFICATE"
  | "BANK_IBAN_LETTER"
  | "UNIVERSITY_CARD";

const CORE_DOCUMENT_DEFAULTS: Record<
  CoreDocumentCode,
  { nameEn: string; nameAr: string; canRequest: boolean; hasNumber: boolean; hasIssueDate: boolean; hasExpiryDate: boolean; hasIssuedBy: boolean }
> = {
  PASSPORT: {
    nameEn: "Passport",
    nameAr: "جواز السفر",
    canRequest: true,
    hasNumber: true,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: true,
  },
  RESIDENCY: {
    nameEn: "Iqomah / Student Visa",
    nameAr: "الإقامة / فيزا الطالب",
    canRequest: true,
    hasNumber: true,
    hasIssueDate: false,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  PHOTO: {
    nameEn: "Personal Photo",
    nameAr: "الصورة الشخصية",
    canRequest: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  HIGH_SCHOOL_CERTIFICATE: {
    nameEn: "High School Certificate",
    nameAr: "شهادة الثانوية",
    canRequest: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  BANK_IBAN_LETTER: {
    nameEn: "Bank IBAN Letter",
    nameAr: "خطاب الآيبان البنكي",
    canRequest: false,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  UNIVERSITY_CARD: {
    nameEn: "University Card",
    nameAr: "البطاقة الجامعية",
    canRequest: false,
    hasNumber: false,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
};

function docTypeConnectOrCreate(code: CoreDocumentCode) {
  const def = CORE_DOCUMENT_DEFAULTS[code];
  return {
    where: { code },
    create: {
      code,
      nameEn: def.nameEn,
      nameAr: def.nameAr,
      isSystem: true,
      active: true,
      canSelfUpload: true,
      canRequest: def.canRequest,
      allowMultiple: false,
      savesToVault: true,
      hasNumber: def.hasNumber,
      hasIssueDate: def.hasIssueDate,
      hasExpiryDate: def.hasExpiryDate,
      hasIssuedBy: def.hasIssuedBy,
    },
  };
}
import { readProgramRef, resolveProgramRefs } from "@/lib/server/programs";
import { DEFAULT_PROFILE_EDIT_POLICY, type ProfileEditPolicy } from "@/lib/profile-edit-policy";
import { normalizeSaudiMobile } from "@/lib/phone";
import { getProfileEditPolicy } from "@/lib/server/profile-edit-policy";
import {
  UNIVERSITY_ID_ERROR,
  formatUniversityId,
  isValidUniversityId,
  normalizeUniversityId,
} from "@/lib/university-id";

/**
 * Students API: body parsing and response shape.
 *
 * The pages still send and read the v1 flat field names (snake_case, the old iqomah/iqamah
 * aliases, passport_* / residency_* fields), so input accepts every alias and output includes
 * both spellings. Passport and residency details are stored on StudentDocument rows and the
 * program on the Program table; this module maps between the two shapes.
 *
 * Only universityId, englishName and password are required to create a student (matching the
 * schema, so bulk uploads can bring partial records); every field that is given is validated.
 */

// ─── Shared validators ──────────────────────────────────────────────────────

const text = z.string().min(1).max(500);
const optText = z.string().max(500).nullish();
/** Safe file reference: either a strict file-ID token or an https:// URL (rejects traversal & javascript:/data: URIs). */
const FILE_ID_TOKEN = /^[a-zA-Z0-9_-]{1,128}$/;
const fileIdOnly = z.string().regex(FILE_ID_TOKEN, "must be a valid file ID");
const fileRef = z
  .string()
  .min(1)
  .max(2048)
  .refine((v) => {
    if (FILE_ID_TOKEN.test(v)) return true;
    try {
      const parsed = new URL(v);
      return parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "must be a valid file ID or https:// URL");

/** "YYYY-MM-DD" (or a full ISO string) → Date at UTC midnight, for @db.Date columns. */
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "must be a date (YYYY-MM-DD)")
  .refine((s) => {
    const iso = s.slice(0, 10);
    const d = new Date(`${iso}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
  }, "must be a valid calendar date (YYYY-MM-DD)")
  .transform((s) => new Date(`${s.slice(0, 10)}T00:00:00.000Z`));

const RESIDENCY_NUMBER = /^[234]\d{9}$/;

/** Residency type comes from the first digit: 2 → Iqomah, 3/4 → student visa. */
export function residencyTypeOf(residencyNumber: string) {
  return residencyNumber.startsWith("2") ? ("IQOMAH" as const) : ("STUDENT_VISA" as const);
}

/**
 * University ID = login username (Better Auth username plugin). "S202120" / "202120" are stored
 * as "202120"; same normalization and rule the plugin uses at sign-in (lib/university-id.ts).
 * Errors are reported under `universityId`.
 */
const loginIdSchema = z.object({
  universityId: z.string().transform(normalizeUniversityId).refine(isValidUniversityId, UNIVERSITY_ID_ERROR),
});
const parseLoginId = (value: string) => loginIdSchema.parse({ universityId: value }).universityId;

const has = (body: Record<string, unknown>, k: string) =>
  Object.prototype.hasOwnProperty.call(body, k);

/** Empty strings from cleared inputs mean "no value". */
const clean = (v: unknown) => (typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v);

// ─── Profile fields (student + user rows) ───────────────────────────────────

/** Canonical field → accepted body keys, first one present wins. */
const ALIASES = {
  arabicName: ["arabicName", "arabic_name"],
  englishName: ["englishName", "english_name"],
  universityId: ["universityId", "university_id"],
  nationality: ["nationality"],
  phone: ["phone"],
  arrivalDate: ["arrivalDate", "arrival_date"],
  academicYear: ["academicYear", "academic_year"],
  academicStatus: ["academicStatus", "academic_status"],
  residenceStatus: ["residenceStatus", "residence_status"],
  roomNumber: ["roomNumber", "room_number"],
  address: ["address"],
  adminNotes: ["adminNotes", "admin_notes"],
} as const;

type Field = keyof typeof ALIASES;

function normalize(body: Record<string, unknown>): Partial<Record<Field, unknown>> {
  const out: Partial<Record<Field, unknown>> = {};
  for (const [field, keys] of Object.entries(ALIASES) as [Field, readonly string[]][]) {
    const key = keys.find((k) => has(body, k));
    if (key !== undefined) out[field] = clean(body[key]);
  }
  return out;
}

const profileShape = {
  arabicName: optText,
  englishName: text,
  universityId: z.union([z.string(), z.number()]).transform(String).pipe(text),
  nationality: optText,
  phone: optText,
  arrivalDate: date.nullish(),
  academicYear: optText,
  academicStatus: z.enum(["ACTIVE", "ON_LEAVE"]),
  residenceStatus: z.enum(["INSIDE_SAKAN", "OUTSIDE_SAKAN"]),
  roomNumber: optText,
  address: optText,
  adminNotes: optText,
};

/** Missing, null or empty (cleared input) all report "required". */
const required = z.string({ error: "required" }).min(1, "required").max(500);

/** Updates may change the required fields but not clear them (null or "" → "required"). */
const updateProfileSchema = z
  .object({
    ...profileShape,
    arabicName: required,
    englishName: required,
    universityId: z.union([z.string(), z.number()], { error: "required" }).transform(String).pipe(required),
    nationality: required,
    phone: required,
  })
  .partial();

// ─── Documents ──────────────────────────────────────────────────────────────

type DocField = "fileUrl" | "number" | "issuedAt" | "expiresAt" | "issuedBy";
type DocValues = {
  fileUrl?: string | null;
  number?: string | null;
  issuedAt?: Date | null;
  expiresAt?: Date | null;
  issuedBy?: string | null;
};

/**
 * Document type → its fields → accepted (flat) body keys. The old `*_file_id` keys are still
 * accepted for the file URL so the existing pages keep working.
 */
const DOCUMENT_ALIASES: Record<CoreDocumentCode, Partial<Record<DocField, readonly string[]>>> = {
  PASSPORT: {
    fileUrl: ["passportFileUrl", "passport_file_url", "passportFileId", "passport_file_id"],
    number: ["passportNumber", "passport_number"],
    issuedAt: ["passportIssueDate", "passport_issue_date"],
    expiresAt: ["passportExpiry", "passport_expiry"],
    issuedBy: ["passportIssuingOffice", "passport_issuing_office"],
  },
  RESIDENCY: {
    fileUrl: [
      "residencyFileUrl",
      "residency_file_url",
      "residencyFileId",
      "residency_file_id",
      "iqomah_file_id",
      "iqamah_file_id",
    ],
    number: ["residencyNumber", "residency_number", "iqamahNumber", "iqamah_number", "iqomah_number"],
    expiresAt: ["residencyExpiry", "residency_expiry", "iqamahExpiry", "iqamah_expiry", "iqomah_expiry"],
  },
  PHOTO: { fileUrl: ["photoUrl", "photo_url", "photoFileId", "photo_file_id"] },
  HIGH_SCHOOL_CERTIFICATE: {
    fileUrl: [
      "highSchoolCertificateUrl",
      "high_school_certificate_url",
      "highSchoolCertificateFileId",
      "high_school_certificate_file_id",
    ],
  },
  BANK_IBAN_LETTER: {
    fileUrl: [
      "bankIbanLetterUrl",
      "bank_iban_letter_url",
      "bankIbanLetterFileId",
      "bank_iban_letter_file_id",
    ],
  },
  UNIVERSITY_CARD: {
    fileUrl: ["universityCardUrl", "university_card_url"],
    issuedAt: ["universityCardIssueDate", "university_card_issue_date"],
    expiresAt: ["universityCardExpiry", "university_card_expiry"],
  },
};

function docValidator(type: CoreDocumentCode, field: DocField, self = false) {
  if (field === "issuedAt" || field === "expiresAt") return date;
  if (field === "fileUrl") return self ? fileIdOnly : fileRef;
  if (field === "number" && type === "RESIDENCY") {
    return z.string().regex(RESIDENCY_NUMBER, "must be 10 digits starting with 2, 3 or 4");
  }
  return text;
}

/**
 * Document fields present in the body, per type: a value sets it, null clears it, absent
 * leaves it untouched. Validation errors name the body key that was sent.
 * When `self` is true, fields disallowed by `policy` are ignored before validation so
 * read-only legacy/blank document fields never block unrelated profile edits.
 */
function parseDocuments(
  body: Record<string, unknown>,
  self = false,
  policy: ProfileEditPolicy = DEFAULT_PROFILE_EDIT_POLICY,
) {
  const out = new Map<CoreDocumentCode, DocValues>();
  for (const [type, fields] of Object.entries(DOCUMENT_ALIASES) as [
    CoreDocumentCode,
    Partial<Record<DocField, readonly string[]>>,
  ][]) {
    const allowedSelfFields = self ? selfEditableDocFields(type, policy) : null;
    const values: Record<string, unknown> = {};
    for (const [field, keys] of Object.entries(fields) as [DocField, readonly string[]][]) {
      if (allowedSelfFields && !allowedSelfFields.includes(field)) continue;
      const key = keys.find((k) => has(body, k));
      if (key === undefined) continue;
      const schema = z.object({ [key]: docValidator(type, field, self).nullable() });
      values[field] = schema.parse({ [key]: clean(body[key]) ?? null })[key];
    }
    if (Object.keys(values).length) out.set(type, values as DocValues);
  }
  return out;
}

// ─── Create ─────────────────────────────────────────────────────────────────

/**
 * Creating a student takes only the registration-sheet columns; everything else (email,
 * program, academic year, expiry dates, files, notes…) is filled in later by editing.
 *
 * Required: Arabic and English name, passport number, nationality, phone, university ID and
 * residency number. Optional: arrival date, room number, residence status (default
 * INSIDE_SAKAN) and password. Without a password the initial password is the university number
 * without the leading "S" (e.g. "202120"); either way the student must change it at first sign-in.
 */
const createStudentSchema = z.object({
  arabicName: required,
  englishName: required,
  universityId: z
    .union([z.string(), z.number()], { error: "required" })
    .transform(String)
    .pipe(required)
    .transform(normalizeUniversityId)
    .refine(isValidUniversityId, UNIVERSITY_ID_ERROR),
  nationality: required,
  phone: required,
  passportNumber: required,
  residencyNumber: required.regex(RESIDENCY_NUMBER, "must be 10 digits starting with 2, 3 or 4"),
  arrivalDate: date.nullish(),
  roomNumber: optText,
  residenceStatus: z
    .enum(["INSIDE_SAKAN", "OUTSIDE_SAKAN"])
    .nullish()
    .transform((v) => v ?? "INSIDE_SAKAN"),
  password: z
    .string()
    .min(8, "must be at least 8 characters")
    .max(128, "must be at most 128 characters")
    .nullish(),
});

/** First body key present among `keys`, cleaned (trimmed; "" → null). */
function pick(body: Record<string, unknown>, keys: readonly string[]) {
  const key = keys.find((k) => has(body, k));
  return key === undefined ? undefined : clean(body[key]);
}

/**
 * Body of POST /api/students (or one bulk row) → account + profile. Unknown and non-sheet keys
 * are ignored. Every problem is reported at once (422 listing each field), so a bulk row shows
 * all of its issues together. Synchronous so a whole file can be validated up front.
 */
export function parseCreateStudent(body: Record<string, unknown>) {
  const v = createStudentSchema.parse({
    arabicName: pick(body, ALIASES.arabicName),
    englishName: pick(body, ALIASES.englishName),
    universityId: pick(body, ALIASES.universityId),
    nationality: pick(body, ALIASES.nationality),
    phone: pick(body, ALIASES.phone),
    passportNumber: pick(body, DOCUMENT_ALIASES.PASSPORT.number!),
    residencyNumber: pick(body, DOCUMENT_ALIASES.RESIDENCY.number!),
    arrivalDate: pick(body, ALIASES.arrivalDate),
    roomNumber: pick(body, ALIASES.roomNumber),
    residenceStatus: pick(body, ALIASES.residenceStatus),
    password: pick(body, ["password"]),
  });

  const profile = {
    arabicName: v.arabicName,
    nationality: v.nationality,
    phone: v.phone,
    arrivalDate: v.arrivalDate ?? null,
    residenceStatus: v.residenceStatus,
    roomNumber: v.residenceStatus === "INSIDE_SAKAN" ? (v.roomNumber ?? null) : null,
    documents: {
      create: [
        {
          documentType: { connectOrCreate: docTypeConnectOrCreate("PASSPORT") },
          source: "STAFF_ENTRY" as const,
          number: v.passportNumber,
        },
        {
          documentType: { connectOrCreate: docTypeConnectOrCreate("RESIDENCY") },
          source: "STAFF_ENTRY" as const,
          number: v.residencyNumber,
        },
      ],
    },
  } satisfies CreateStudentInput["profile"];

  return {
    account: {
      universityId: v.universityId,
      email: null,
      // Student onboarding policy: initial password defaults to the normalized universityId
      // (digits without leading "S"), hashed directly via Better Auth's hasher with
      // mustChangePassword=true (Better Auth only enforces minPasswordLength on newPassword).
      password: v.password ?? v.universityId.trim(),
    },
    profile,
    docNumbers: {
      passport: v.passportNumber,
      residency: v.residencyNumber,
    },
    name: v.englishName,
  };
}

export type CreateStudentInput = {
  account: {
    universityId: string;
    email: string | null;
    password: string;
  };
  profile: Omit<Prisma.StudentCreateInput, "user" | "documents"> & {
    documents: {
      create: Prisma.StudentDocumentCreateWithoutStudentInput[];
    };
  };
  docNumbers: {
    passport: string | null;
    residency: string | null;
  };
  name: string;
};

const singleCreateStudentSchema = createStudentSchema.extend({
  email: z
    .string({ error: "required" })
    .min(1, "required")
    .pipe(z.email())
    .transform((e) => e.toLowerCase()),
  address: optText,
  academicYear: optText,
  academicStatus: z
    .enum(["ACTIVE", "ON_LEAVE"])
    .nullish()
    .transform((v) => v ?? "ACTIVE"),
});

/**
 * Body of single POST /api/students → account + profile.
 * Requires email alongside the registration-sheet fields, and persists any optional academic,
 * housing, or document fields supplied in the form. Bulk creation (POST /api/students/bulk)
 * continues using parseCreateStudent unchanged.
 */
export async function parseSingleCreateStudent(
  body: Record<string, unknown>,
): Promise<{ input: CreateStudentInput; referencedFileIds: string[] }> {
  const v = singleCreateStudentSchema.parse({
    email: pick(body, ["email"]),
    arabicName: pick(body, ALIASES.arabicName),
    englishName: pick(body, ALIASES.englishName),
    universityId: pick(body, ALIASES.universityId),
    nationality: pick(body, ALIASES.nationality),
    phone: pick(body, ALIASES.phone),
    passportNumber: pick(body, DOCUMENT_ALIASES.PASSPORT.number!),
    residencyNumber: pick(body, DOCUMENT_ALIASES.RESIDENCY.number!),
    arrivalDate: pick(body, ALIASES.arrivalDate),
    roomNumber: pick(body, ALIASES.roomNumber),
    address: pick(body, ALIASES.address),
    residenceStatus: pick(body, ALIASES.residenceStatus),
    academicYear: pick(body, ALIASES.academicYear),
    academicStatus: pick(body, ALIASES.academicStatus),
    password: pick(body, ["password"]),
  });

  const programRef = readProgramRef(body);
  let programId: string | null = null;
  if (programRef !== undefined && programRef !== null) {
    const [resolved] = await resolveProgramRefs([programRef]);
    programId = resolved ?? null;
  }

  const parsedDocs = parseDocuments(body);
  const documentsCreate: Prisma.StudentDocumentCreateWithoutStudentInput[] = [];
  const referencedFileIds: string[] = [];

  const fileLinkOf = (values: DocValues) => {
    const ref = values.fileUrl;
    if (typeof ref === "string" && FILE_ID_TOKEN.test(ref)) {
      referencedFileIds.push(ref);
      return { file: { connect: { id: ref } } };
    }
    return {};
  };

  const passportDoc = parsedDocs.get("PASSPORT") ?? {};
  documentsCreate.push({
    documentType: { connectOrCreate: docTypeConnectOrCreate("PASSPORT") },
    source: "STAFF_ENTRY",
    ...passportDoc,
    ...fileLinkOf(passportDoc),
    number: v.passportNumber,
  });

  const residencyDoc = parsedDocs.get("RESIDENCY") ?? {};
  documentsCreate.push({
    documentType: { connectOrCreate: docTypeConnectOrCreate("RESIDENCY") },
    source: "STAFF_ENTRY",
    ...residencyDoc,
    ...fileLinkOf(residencyDoc),
    number: v.residencyNumber,
  });

  for (const [type, values] of parsedDocs.entries()) {
    if (type === "PASSPORT" || type === "RESIDENCY") continue;
    const hasValue = Object.values(values).some((val) => val !== null && val !== undefined);
    if (hasValue) {
      documentsCreate.push({
        documentType: { connectOrCreate: docTypeConnectOrCreate(type) },
        source: "STAFF_ENTRY",
        ...values,
        ...fileLinkOf(values),
      });
    }
  }

  const profile = {
    arabicName: v.arabicName,
    nationality: v.nationality,
    phone: v.phone,
    arrivalDate: v.arrivalDate ?? null,
    ...(programId ? { program: { connect: { id: programId } } } : {}),
    academicYear: v.academicYear ?? null,
    academicStatus: v.academicStatus,
    residenceStatus: v.residenceStatus,
    roomNumber: v.residenceStatus === "INSIDE_SAKAN" ? (v.roomNumber ?? null) : null,
    address: v.residenceStatus === "OUTSIDE_SAKAN" ? (v.address ?? null) : null,
    documents: {
      create: documentsCreate,
    },
  } satisfies CreateStudentInput["profile"];

  return {
    input: {
      account: {
        universityId: v.universityId,
        email: v.email,
        password: v.password ?? v.universityId.trim(),
      },
      profile,
      docNumbers: {
        passport: v.passportNumber,
        residency: v.residencyNumber,
      },
      name: v.englishName,
    },
    referencedFileIds,
  };
}

// ─── Update ─────────────────────────────────────────────────────────────────

/** Fields a student may not change on their own profile. */
const STAFF_ONLY_FIELDS: Field[] = ["universityId", "academicStatus", "adminNotes"];

/** Profile field → the self-edit policy switch that allows it (lib/profile-edit-policy.ts). */
const SELF_EDIT_SWITCH: Partial<Record<Field, keyof ProfileEditPolicy>> = {
  arabicName: "allowArabicName",
  englishName: "allowEnglishName",
  phone: "allowPhone",
  nationality: "allowNationality",
  academicYear: "allowAcademicYear",
  arrivalDate: "allowArrivalDate",
  residenceStatus: "allowResidenceStatus",
  roomNumber: "allowRoomNumber",
  address: "allowAddress",
};

/**
 * Document fields a student may set on their own profile. Passport / residency numbers are
 * never self-editable: they are unique across students, so accepting them would reveal whether
 * another student holds a number (409 vs 200) and let a student claim someone else's number.
 */
function selfEditableDocFields(type: CoreDocumentCode, policy: ProfileEditPolicy): DocField[] {
  const fields: DocField[] = policy.allowDocumentsUpload ? ["fileUrl"] : [];
  if (type === "PASSPORT" && policy.allowPassportInfo) fields.push("issuedAt", "expiresAt", "issuedBy");
  if (type === "RESIDENCY" && policy.allowIqamahInfo) fields.push("expiresAt");
  return fields;
}

/**
 * Body of PATCH /api/students/{id|me} → student update (profile, program, documents) and
 * user-row update (new name if the English name changed, new universityId if it changed).
 */
export async function parseUpdateStudent(
  body: Record<string, unknown>,
  current: StudentWithRelations,
  opts: { self: boolean },
) {
  // Self updates keep only what the live profile-edit policy allows. Disallowed keys are dropped,
  // not rejected, because the profile page re-sends every field (unchanged) on save.
  const policy = opts.self ? await getProfileEditPolicy() : DEFAULT_PROFILE_EDIT_POLICY;
  const raw = normalize(body);
  if (opts.self) {
    for (const f of Object.keys(raw) as Field[]) {
      const sw = SELF_EDIT_SWITCH[f];
      if (STAFF_ONLY_FIELDS.includes(f) || !sw || !policy[sw]) delete raw[f];
    }
  }
  const updateSchema = opts.self
    ? updateProfileSchema
    : updateProfileSchema.extend({ phone: optText });
  if (has(raw, "phone")) {
    const rawPhone = raw.phone;
    if (typeof rawPhone === "string") {
      const normalizedPhone = normalizeSaudiMobile(rawPhone);
      if (normalizedPhone) {
        raw.phone = normalizedPhone;
      } else if (rawPhone !== current.phone) {
        throw new z.ZodError([
          {
            code: "custom",
            path: ["phone"],
            message: "must be a valid Saudi mobile number (+966 5X XXX XXXX)",
            input: rawPhone,
          },
        ]);
      }
    }
  }
  const { universityId, englishName, ...p } = updateSchema.parse(raw);

  const data: Prisma.StudentUpdateInput = { ...p };
  const residence = p.residenceStatus ?? current.residenceStatus;
  if (residence === "INSIDE_SAKAN") data.address = null;
  if (residence === "OUTSIDE_SAKAN") data.roomNumber = null;

  const programRef = opts.self && !policy.allowProgramStudy ? undefined : readProgramRef(body);
  const [programId] = await resolveProgramRefs([programRef], [current.programId]);
  if (programId !== undefined) {
    data.program = programId ? { connect: { id: programId } } : { disconnect: true };
  }

  const docs = [...parseDocuments(body, opts.self, policy)].map(
    ([type, values]) => [type, values] as const,
  );
  for (const [type, key] of [["PASSPORT", "passportNumber"], ["RESIDENCY", "residencyNumber"]] as const) {
    const number = docs.find(([t]) => t === type)?.[1].number;
    if (number === null) {
      throw new z.ZodError([{ code: "custom", path: [key], message: "required", input: null }]);
    }
  }
  const referencedFileIds: string[] = [];
  if (docs.length) {
    const toCreate: Prisma.StudentDocumentCreateWithoutStudentInput[] = [];
    const toUpdate: Prisma.StudentDocumentUpdateWithWhereUniqueWithoutStudentInput[] = [];
    for (const [type, values] of docs) {
      const ref = values.fileUrl;
      const isFileToken = typeof ref === "string" && FILE_ID_TOKEN.test(ref);
      if (isFileToken) referencedFileIds.push(ref);
      const createFileLinkData = isFileToken ? { file: { connect: { id: ref } } } : {};

      const existing = current.documents.find(
        (d) => d.isCurrent && d.documentType?.code === type,
      );
      if (existing) {
        toUpdate.push({
          where: { id: existing.id },
          data: {
            ...values,
            ...(values.fileUrl !== undefined && isFileToken ? { file: { connect: { id: ref } } } : {}),
            ...(values.fileUrl === null && existing.fileId ? { file: { disconnect: true } } : {}),
          },
        });
      } else {
        toCreate.push({
          documentType: { connectOrCreate: docTypeConnectOrCreate(type) },
          source: opts.self ? "SELF_UPLOAD" : "STAFF_ENTRY",
          ...values,
          ...createFileLinkData,
        });
      }
    }
    data.documents = {
      ...(toCreate.length ? { create: toCreate } : {}),
      ...(toUpdate.length ? { update: toUpdate } : {}),
    };
  }

  const user: Prisma.UserUpdateInput = {};
  if (englishName) user.name = englishName;
  if (universityId !== undefined) user.universityId = parseLoginId(universityId);
  // Email is optional and set after creation (e.g. for password reset); staff only.
  if (!opts.self && has(body, "email")) {
    user.email = z
      .object({ email: z.email().transform((e) => e.toLowerCase()).nullable() })
      .parse({ email: clean(body.email) ?? null }).email;
  }
  return {
    data,
    user: Object.keys(user).length ? user : undefined,
    referencedFileIds,
  };
}

// ─── Output ─────────────────────────────────────────────────────────────────

export const studentInclude = {
  user: {
    select: {
      id: true,
      email: true,
      name: true,
      universityId: true,
      staffScopes: true,
      staffPreset: true,
      staffTitle: true,
    },
  },
  program: { select: { id: true, nameEn: true, nameAr: true } },
  documents: {
    where: { isCurrent: true },
    include: {
      documentType: { select: { id: true, code: true, nameEn: true, nameAr: true } },
    },
  },
} satisfies Prisma.StudentInclude;

type StudentDocumentWithType = StudentDocument & {
  documentType: Pick<DocumentType, "id" | "code" | "nameEn" | "nameAr"> | null;
};

type StudentWithRelations = Student & {
  user: Pick<
    User,
    "id" | "email" | "name" | "universityId" | "staffScopes" | "staffPreset" | "staffTitle"
  >;
  program: Pick<Program, "id" | "nameEn" | "nameAr"> | null;
  documents: StudentDocumentWithType[];
};

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

/** Response shape: camelCase plus the snake_case / legacy names the pages read. */
export function toStudentDto(
  s: StudentWithRelations,
  opts: { includeSensitive?: boolean } = {},
) {
  const includeSensitive = opts.includeSensitive ?? true;
  const doc = (code: CoreDocumentCode) =>
    includeSensitive
      ? s.documents.find((d) => d.isCurrent && d.documentType?.code === code)
      : undefined;
  const passport = doc("PASSPORT");
  const residency = doc("RESIDENCY");
  const photo = doc("PHOTO")?.fileUrl ?? null;
  const highSchool = doc("HIGH_SCHOOL_CERTIFICATE")?.fileUrl ?? null;
  const bankIban = doc("BANK_IBAN_LETTER")?.fileUrl ?? null;
  const universityCard = doc("UNIVERSITY_CARD");
  const residencyNumber = residency?.number ?? null;
  const residencyType = residencyNumber ? residencyTypeOf(residencyNumber) : null;
  const programName = s.program?.nameEn ?? null;
  const staffScopes = s.user.staffScopes ?? [];

  return {
    id: s.userId,
    user_id: s.userId,
    email: s.user.email,
    full_name: s.user.name || s.arabicName,

    arabicName: s.arabicName,
    arabic_name: s.arabicName,
    englishName: s.user.name,
    english_name: s.user.name,
    universityId: formatUniversityId(s.user.universityId),
    university_id: formatUniversityId(s.user.universityId),
    nationality: s.nationality,
    phone: s.phone,
    arrivalDate: day(s.arrivalDate),
    arrival_date: day(s.arrivalDate),

    programId: s.program?.id ?? null,
    program_id: s.program?.id ?? null,
    programStudy: programName,
    program_study: programName,
    program: programName,
    programNameAr: s.program?.nameAr ?? null,
    academicYear: s.academicYear,
    academic_year: s.academicYear,
    academicStatus: s.academicStatus,

    residenceStatus: s.residenceStatus,
    roomNumber: s.roomNumber,
    room_number: s.roomNumber,
    address: s.address,

    passportNumber: passport?.number ?? null,
    passport_number: passport?.number ?? null,
    passportExpiry: day(passport?.expiresAt),
    passport_expiry: day(passport?.expiresAt),
    passportIssueDate: day(passport?.issuedAt),
    passport_issue_date: day(passport?.issuedAt),
    passportIssuingOffice: passport?.issuedBy ?? null,
    passport_issuing_office: passport?.issuedBy ?? null,

    residencyNumber,
    residency_number: residencyNumber,
    iqomah_number: residencyNumber,
    residencyExpiry: day(residency?.expiresAt),
    residency_expiry: day(residency?.expiresAt),
    iqomah_expiry: day(residency?.expiresAt),
    residencyType,
    residency_type: residencyType,

    documents: includeSensitive
      ? s.documents.map((d) => ({
          id: d.id,
          type: d.documentType?.code ?? null,
          documentTypeId: d.documentTypeId,
          nameEn: d.documentType?.nameEn ?? d.customName,
          nameAr: d.documentType?.nameAr ?? d.customName,
          customName: d.customName,
          source: d.source,
          fileId: d.fileId,
          fileUrl: d.fileUrl,
          number: d.number,
          issuedAt: day(d.issuedAt),
          expiresAt: day(d.expiresAt),
          issuedBy: d.issuedBy,
          updatedAt: d.updatedAt.toISOString(),
        }))
      : [],
    // File URLs. The *_file_id names are legacy aliases the pages still read; they hold the URL.
    passportFileUrl: passport?.fileUrl ?? null,
    passport_file_url: passport?.fileUrl ?? null,
    passport_file_id: passport?.fileUrl ?? null,
    residencyFileUrl: residency?.fileUrl ?? null,
    residency_file_url: residency?.fileUrl ?? null,
    residency_file_id: residency?.fileUrl ?? null,
    iqomah_file_id: residency?.fileUrl ?? null,
    photoUrl: photo,
    photo_url: photo,
    highSchoolCertificateUrl: highSchool,
    high_school_certificate_url: highSchool,
    bankIbanLetterUrl: bankIban,
    bank_iban_letter_url: bankIban,
    universityCardUrl: universityCard?.fileUrl ?? null,
    university_card_url: universityCard?.fileUrl ?? null,
    universityCardIssueDate: day(universityCard?.issuedAt),
    university_card_issue_date: day(universityCard?.issuedAt),
    universityCardExpiry: day(universityCard?.expiresAt),
    university_card_expiry: day(universityCard?.expiresAt),
    adminNotes: includeSensitive ? s.adminNotes : null,
    isStaffAssistant: staffScopes.length > 0,
    staffPreset: s.user.staffPreset ?? null,
    staffTitle: s.user.staffTitle ?? null,

    created_at: s.createdAt.toISOString(),
    updated_at: s.updatedAt.toISOString(),
  };
}
