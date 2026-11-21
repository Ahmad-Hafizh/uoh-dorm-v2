import { z } from "zod";
import type {
  Prisma,
  Program,
  Student,
  StudentDocument,
  StudentDocumentType,
  User,
} from "@/prisma/generated/prisma/client";
import { readProgramRef, resolveProgramRefs } from "@/lib/server/programs";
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

const text = z.string().min(1);
const optText = z.string().nullish();
/** "YYYY-MM-DD" (or a full ISO string) → Date at UTC midnight, for @db.Date columns. */
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, "must be a date (YYYY-MM-DD)")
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

const createProfileSchema = z.object(profileShape).extend({
  academicStatus: profileShape.academicStatus.default("ACTIVE"),
  residenceStatus: profileShape.residenceStatus.default("INSIDE_SAKAN"),
});
const updateProfileSchema = z.object(profileShape).partial();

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
const DOCUMENT_ALIASES: Record<StudentDocumentType, Partial<Record<DocField, readonly string[]>>> = {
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

function docValidator(type: StudentDocumentType, field: DocField) {
  if (field === "issuedAt" || field === "expiresAt") return date;
  if (field === "number" && type === "RESIDENCY") {
    return z.string().regex(RESIDENCY_NUMBER, "must be 10 digits starting with 2, 3 or 4");
  }
  return text;
}

/**
 * Document fields present in the body, per type: a value sets it, null clears it, absent
 * leaves it untouched. Validation errors name the body key that was sent.
 */
function parseDocuments(body: Record<string, unknown>) {
  const out = new Map<StudentDocumentType, DocValues>();
  for (const [type, fields] of Object.entries(DOCUMENT_ALIASES) as [
    StudentDocumentType,
    Partial<Record<DocField, readonly string[]>>,
  ][]) {
    const values: Record<string, unknown> = {};
    for (const [field, keys] of Object.entries(fields) as [DocField, readonly string[]][]) {
      const key = keys.find((k) => has(body, k));
      if (key === undefined) continue;
      const schema = z.object({ [key]: docValidator(type, field).nullable() });
      values[field] = schema.parse({ [key]: clean(body[key]) ?? null })[key];
    }
    if (Object.keys(values).length) out.set(type, values as DocValues);
  }
  return out;
}

// ─── Create ─────────────────────────────────────────────────────────────────

const accountSchema = z.object({
  // Optional: only needed for email flows such as password reset.
  email: z
    .email()
    .transform((e) => e.toLowerCase())
    .nullish()
    .transform((e) => e ?? null),
  password: z.string().min(8, "must be at least 8 characters"),
});

/**
 * Body of POST /api/students (or one bulk row) → account + profile. Synchronous so a whole
 * file can be validated up front; the program is resolved later (resolveProgramRefs).
 */
export function parseCreateStudent(body: Record<string, unknown>) {
  const account = accountSchema.parse({
    email: clean(body.email) ?? null,
    password: body.password,
  });
  // English name is the user's display name (user.name), not a student column.
  const { universityId, englishName, ...p } = createProfileSchema.parse(normalize(body));
  const documents = [...parseDocuments(body)].flatMap(([type, values]) => {
    const set: DocValues = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v != null),
    );
    return Object.keys(set).length ? [{ type, ...set }] : [];
  });

  const profile = {
    ...p,
    roomNumber: p.residenceStatus === "INSIDE_SAKAN" ? p.roomNumber : null,
    address: p.residenceStatus === "OUTSIDE_SAKAN" ? p.address : null,
    documents: { create: documents },
  } satisfies Omit<Prisma.StudentUncheckedCreateInput, "userId">;

  return {
    account: { ...account, universityId: parseLoginId(universityId) },
    profile,
    program: readProgramRef(body),
    name: englishName,
  };
}

export type CreateStudentInput = ReturnType<typeof parseCreateStudent>;

// ─── Update ─────────────────────────────────────────────────────────────────

/** Fields a student may not change on their own profile. */
const STAFF_ONLY_FIELDS: Field[] = ["universityId", "academicStatus", "adminNotes"];

/**
 * Body of PATCH /api/students/{id|me} → student update (profile, program, documents) and
 * user-row update (new name if the English name changed, new universityId if it changed).
 */
export async function parseUpdateStudent(
  body: Record<string, unknown>,
  current: Student,
  opts: { self: boolean },
) {
  const raw = normalize(body);
  if (opts.self) for (const f of STAFF_ONLY_FIELDS) delete raw[f];
  const { universityId, englishName, ...p } = updateProfileSchema.parse(raw);

  const data: Prisma.StudentUpdateInput = { ...p };
  const residence = p.residenceStatus ?? current.residenceStatus;
  if (residence === "INSIDE_SAKAN") data.address = null;
  if (residence === "OUTSIDE_SAKAN") data.roomNumber = null;

  const [programId] = await resolveProgramRefs([readProgramRef(body)], [current.programId]);
  if (programId !== undefined) {
    data.program = programId ? { connect: { id: programId } } : { disconnect: true };
  }

  const docs = [...parseDocuments(body)];
  if (docs.length) {
    data.documents = {
      upsert: docs.map(([type, values]) => ({
        where: { studentId_type: { studentId: current.userId, type } },
        create: { type, ...values },
        update: values,
      })),
    };
  }

  const user: Prisma.UserUpdateInput = {};
  if (englishName) user.name = englishName;
  if (universityId !== undefined) user.universityId = parseLoginId(universityId);
  return { data, user: Object.keys(user).length ? user : undefined };
}

// ─── Output ─────────────────────────────────────────────────────────────────

export const studentInclude = {
  user: { select: { id: true, email: true, name: true, universityId: true } },
  program: { select: { id: true, nameEn: true, nameAr: true } },
  documents: true,
} satisfies Prisma.StudentInclude;

type StudentWithRelations = Student & {
  user: Pick<User, "id" | "email" | "name" | "universityId">;
  program: Pick<Program, "id" | "nameEn" | "nameAr"> | null;
  documents: StudentDocument[];
};

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

/** Response shape: camelCase plus the snake_case / legacy names the pages read. */
export function toStudentDto(s: StudentWithRelations) {
  const doc = (type: StudentDocumentType) => s.documents.find((d) => d.type === type);
  const passport = doc("PASSPORT");
  const residency = doc("RESIDENCY");
  const photo = doc("PHOTO")?.fileUrl ?? null;
  const highSchool = doc("HIGH_SCHOOL_CERTIFICATE")?.fileUrl ?? null;
  const bankIban = doc("BANK_IBAN_LETTER")?.fileUrl ?? null;
  const universityCard = doc("UNIVERSITY_CARD");
  const residencyNumber = residency?.number ?? null;
  const residencyType = residencyNumber ? residencyTypeOf(residencyNumber) : null;
  const programName = s.program?.nameEn ?? null;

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

    documents: s.documents.map((d) => ({
      type: d.type,
      fileUrl: d.fileUrl,
      number: d.number,
      issuedAt: day(d.issuedAt),
      expiresAt: day(d.expiresAt),
      issuedBy: d.issuedBy,
      updatedAt: d.updatedAt.toISOString(),
    })),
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
    adminNotes: s.adminNotes,

    created_at: s.createdAt.toISOString(),
    updated_at: s.updatedAt.toISOString(),
  };
}
