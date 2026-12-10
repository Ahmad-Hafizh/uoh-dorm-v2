import { isValidUniversityId, normalizeUniversityId } from "@/lib/university-id";

export const CUSTOM_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "email",
  "tel",
  "date",
  "time",
  "file",
  "select",
  "single_choice",
  "multi_choice",
] as const;

export type FieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const PROFILE_FIELD_KEYS = [
  "full_name",
  "arabic_name",
  "email",
  "phone",
  "nationality",
  "program",
  "academic_year",
  "room_number",
  "residence_status",
  "address",
  "arrival_date",
  "passport_number",
  "passport_expiry",
  "passport_file",
  "iqomah_number",
  "iqomah_expiry",
  "iqomah_file",
] as const;

export type ProfileFieldKey = (typeof PROFILE_FIELD_KEYS)[number];

export type FormField = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  profileKey?: ProfileFieldKey;
};

export type AnswerValue = string | string[];

export const MAX_CUSTOM_FIELDS = 20;
export const MAX_CHOICES = 30;

export function hasChoices(type: FieldType): boolean {
  return type === "select" || type === "single_choice" || type === "multi_choice";
}

/** Safely extracts stored custom fields array from a form record. */
export function fieldsOf(form: { fields?: unknown } | null | undefined): FormField[] {
  const raw = form?.fields;
  if (!Array.isArray(raw)) return [];
  return raw as FormField[];
}

/** Validates and normalizes an admin-submitted custom field list. Returns null if invalid. */
export function cleanFieldConfig(input: unknown): FormField[] | null {
  if (!Array.isArray(input) || input.length > MAX_CUSTOM_FIELDS) return null;
  const out: FormField[] = [];
  const ids = new Set<string>();

  for (const raw of input) {
    if (!raw || typeof raw !== "object") return null;
    const f = raw as Record<string, unknown>;
    const id = typeof f.id === "string" ? f.id : "";
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || ids.has(id) || id === "universityId") return null;
    ids.add(id);

    const label = typeof f.label === "string" ? f.label.trim() : "";
    const type = f.type as FieldType;
    if (!label || label.length > 120 || !CUSTOM_FIELD_TYPES.includes(type)) return null;

    const field: FormField = { id, label, type, required: f.required === true };

    if (f.profileKey !== undefined && f.profileKey !== null && f.profileKey !== "") {
      if (
        typeof f.profileKey !== "string" ||
        !(PROFILE_FIELD_KEYS as readonly string[]).includes(f.profileKey)
      ) {
        return null;
      }
      field.profileKey = f.profileKey as ProfileFieldKey;
    }

    if (hasChoices(type)) {
      if (!Array.isArray(f.options)) return null;
      const seen = new Set<string>();
      const options: string[] = [];
      for (const o of f.options) {
        if (typeof o !== "string") continue;
        const trimmed = o.trim();
        if (!trimmed) continue;
        const key = trimmed.toLocaleLowerCase();
        if (seen.has(key)) return null;
        seen.add(key);
        options.push(trimmed);
      }
      if (!options.length || options.length > MAX_CHOICES || options.some((o) => o.length > 100)) {
        return null;
      }
      field.options = options;
    }

    out.push(field);
  }

  return out;
}

export const toAsciiDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));

/**
 * Normalizes a student-typed University ID for dorm lookup:
 * converts Arabic-Indic digits to ASCII, strips spaces/dashes/dots/slashes,
 * and drops a leading S/s (matching user.universityId in uoh-dorm-v2).
 */
export function cleanSubmittedUniversityId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const stripped = toAsciiDigits(raw).replace(/[\s.\-_/]/g, "");
  const normalized = normalizeUniversityId(stripped);
  return isValidUniversityId(normalized) ? normalized : null;
}

const phoneOk = (v: string, minDigits: number) => {
  const digits = v.replace(/\D/g, "").length;
  return /^\+?[\d\s().\-]+$/.test(v) && digits >= minDigits && digits <= 15;
};

export type FieldProblem = { field: string; problem: "required" | "format" };

/**
 * Validates University ID + custom field answers against the form's custom field schema.
 * When `manualMode` is true, custom fields are treated as optional (only University ID is required),
 * matching uoh-form's manual attendance workflow.
 */
export function cleanSubmission(
  fields: FormField[],
  body: { universityId?: unknown; answers?: unknown },
  opts: { manualMode?: boolean } = {},
): { universityId: string; answers: Record<string, AnswerValue> } | FieldProblem {
  const rawUid = typeof body.universityId === "string" ? body.universityId.trim() : "";
  if (!rawUid) return { field: "universityId", problem: "required" };
  const universityId = cleanSubmittedUniversityId(rawUid);
  if (!universityId) return { field: "universityId", problem: "format" };

  const rawAnswers =
    body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
      ? (body.answers as Record<string, unknown>)
      : {};

  const answers: Record<string, AnswerValue> = {};

  for (const f of fields) {
    const required = opts.manualMode ? false : f.required;
    const rawVal = rawAnswers[f.id];

    if (f.type === "multi_choice") {
      const arr = Array.isArray(rawVal)
        ? rawVal.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean)
        : [];
      const unique = [...new Set(arr)];
      if (!unique.length) {
        if (required) return { field: f.id, problem: "required" };
        continue;
      }
      if (unique.some((v) => !f.options?.includes(v))) {
        return { field: f.id, problem: "format" };
      }
      answers[f.id] = unique;
      continue;
    }

    const v = typeof rawVal === "string" ? rawVal.trim() : "";
    if (!v) {
      if (required) return { field: f.id, problem: "required" };
      continue;
    }

    const bad: FieldProblem = { field: f.id, problem: "format" };
    const max = f.type === "textarea" ? 2000 : 300;
    if (v.length > max) return bad;
    if (f.type === "number" && !/^-?\d+([.,]\d+)?$/.test(toAsciiDigits(v))) return bad;
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return bad;
    if (f.type === "tel" && !phoneOk(toAsciiDigits(v), 5)) return bad;
    if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return bad;
    if (f.type === "time" && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v)) return bad;
    if (f.type === "file" && !/^[a-zA-Z0-9_-]{1,128}$/.test(v)) return bad;
    if ((f.type === "select" || f.type === "single_choice") && !f.options?.includes(v)) return bad;

    answers[f.id] = f.type === "number" || f.type === "tel" ? toAsciiDigits(v) : v;
  }

  return { universityId, answers };
}

/** Extracts all FileRecord IDs referenced by `file`-type fields in cleaned answers. */
export function extractFileAnswerIds(
  fields: FormField[],
  answers: Record<string, AnswerValue>,
): string[] {
  const ids: string[] = [];
  for (const f of fields) {
    if (f.type !== "file") continue;
    const val = answers[f.id];
    if (typeof val === "string" && val.trim()) {
      ids.push(val.trim());
    }
  }
  return [...new Set(ids)];
}
