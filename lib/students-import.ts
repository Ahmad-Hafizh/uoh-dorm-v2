/**
 * Student bulk upload: CSV → cleaned JSON rows for POST /api/students/bulk.
 *
 * Accepts the registration sheet as exported from Excel / Google Sheets (Arabic or English
 * headers, comma / semicolon / tab separated, quoted fields, UTF-8 with or without BOM).
 * Cleans each value (Arabic-Indic digits → 0-9, invisible direction marks removed, spaces and
 * dashes stripped from numbers, …), then drops rows that are incomplete or can't be processed,
 * with the reason, so the rest of the file can still be imported. The server validates every
 * row again; this module only makes the upload forgiving and the preview accurate.
 *
 * Pure and dependency-free: safe to use in the browser and on the server.
 */
import {
  UNIVERSITY_ID_ERROR,
  isValidUniversityId,
  normalizeUniversityId,
} from "@/lib/university-id";

/** One row of the bulk-create body (the registration-sheet fields). */
export type StudentImportRow = {
  arabicName: string;
  englishName: string;
  universityId: string;
  nationality: string;
  phone: string;
  passportNumber: string;
  residencyNumber: string;
  arrivalDate?: string; // YYYY-MM-DD
  roomNumber?: string;
  residenceStatus?: "INSIDE_SAKAN" | "OUTSIDE_SAKAN";
  password?: string;
};

type Field = keyof StudentImportRow;

export type ImportIssue = {
  line: number;
  universityId: string | null;
  reasons: string[];
};

export type ImportResult = {
  /** Rows ready to send as `{ rows }` to POST /api/students/bulk. */
  rows: StudentImportRow[];
  /** CSV line number (1 = header) of each entry in `rows`, to map server results back. */
  lines: number[];
  /** Rows left out, with why. */
  skipped: ImportIssue[];
  /** Rows kept, but with an optional value dropped (e.g. unreadable arrival date). */
  warnings: ImportIssue[];
  /** Header cells that matched no known column (ignored). */
  ignoredColumns: string[];
};

export const REQUIRED_FIELDS: Field[] = [
  "arabicName",
  "englishName",
  "passportNumber",
  "nationality",
  "phone",
  "universityId",
  "residencyNumber",
];

/** Column headers (Arabic first, as on the registration sheet). Used for the template. */
export const TEMPLATE_HEADERS: [Field, string][] = [
  ["arabicName", "الاسم بالعربي"],
  ["englishName", "الاسم بالإنجليزية"],
  ["passportNumber", "رقم الجواز"],
  ["nationality", "الجنسية"],
  ["phone", "رقم الجوال"],
  ["universityId", "الرقم الجامعي"],
  ["residencyNumber", "رقم الاقامة"],
  ["arrivalDate", "تاريخ الوصول"],
  ["roomNumber", "رقم الغرفة"],
];

const LABEL: Record<Field, string> = {
  arabicName: "Arabic name",
  englishName: "English name",
  universityId: "University ID",
  nationality: "Nationality",
  phone: "Phone",
  passportNumber: "Passport number",
  residencyNumber: "Residency number",
  arrivalDate: "Arrival date",
  roomNumber: "Room number",
  residenceStatus: "Residence status",
  password: "Password",
};

// ─── Text cleaning ──────────────────────────────────────────────────────────

/** Arabic-Indic (٠-٩) and extended/Persian (۰-۹) digits → ASCII. */
function asciiDigits(s: string) {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** BOM, zero-width and bidi control characters that Excel/Sheets leave in RTL cells. */
const INVISIBLE = /[﻿​-‏‪-‮⁦-⁩­]/g;

function cleanText(raw: string) {
  return asciiDigits(raw.replace(INVISIBLE, "")).replace(/\s+/g, " ").trim();
}

/** Header cell → comparison key: lower case, no spaces/punctuation, Arabic letter variants unified. */
function headerKey(raw: string) {
  return cleanText(raw)
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // harakat, tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const HEADER_ALIASES: Record<Field, string[]> = {
  arabicName: [
    "الاسم بالعربي",
    "الاسم العربي",
    "الاسم بالعربية",
    "arabic name",
    "arabicName",
    "name ar",
    "arabic_name",
  ],
  englishName: [
    "الاسم بالإنجليزية",
    "الاسم بالانجليزي",
    "الاسم بالإنجليزي",
    "الاسم الانجليزي",
    "english name",
    "englishName",
    "name en",
    "english_name",
    "name",
  ],
  passportNumber: [
    "رقم الجواز",
    "رقم جواز السفر",
    "الجواز",
    "passport",
    "passport number",
    "passport no",
    "passportNumber",
    "passport_number",
  ],
  nationality: ["الجنسية", "nationality", "country"],
  phone: [
    "رقم الجوال",
    "الجوال",
    "رقم الهاتف",
    "الهاتف",
    "phone",
    "mobile",
    "phone number",
    "mobile number",
  ],
  universityId: [
    "الرقم الجامعي",
    "رقم الطالب",
    "university id",
    "universityId",
    "university_id",
    "student id",
    "student number",
  ],
  residencyNumber: [
    "رقم الاقامة",
    "رقم الإقامة",
    "رقم الهوية",
    "الاقامة",
    "residency number",
    "residencyNumber",
    "residency_number",
    "iqama",
    "iqama number",
    "iqomah number",
    "national id",
    "id number",
  ],
  arrivalDate: [
    "تاريخ الوصول",
    "arrival date",
    "arrivalDate",
    "arrival_date",
    "arrival",
  ],
  roomNumber: [
    "رقم الغرفة",
    "الغرفة",
    "room",
    "room number",
    "roomNumber",
    "room_number",
  ],
  residenceStatus: [
    "حالة السكن",
    "السكن",
    "residence status",
    "residenceStatus",
    "residence_status",
  ],
  password: ["كلمة المرور", "password"],
};

const HEADER_LOOKUP = new Map<string, Field>(
  (Object.entries(HEADER_ALIASES) as [Field, string[]][]).flatMap(
    ([field, names]) => names.map((n) => [headerKey(n), field] as const),
  ),
);

// ─── CSV parsing ────────────────────────────────────────────────────────────

/** Picks the delimiter that splits the header line into the most cells. */
function detectDelimiter(text: string) {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const counts = [",", ";", "\t"].map(
    (d) => [d, firstLine.split(d).length] as const,
  );
  return counts.sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * RFC 4180 CSV → rows of cells, each with its starting line number (quoted cells may span
 * lines). Handles quoted fields, doubled quotes, CRLF/LF and a leading BOM.
 */
export function parseCsv(text: string): { cells: string[]; line: number }[] {
  const src = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(src);
  const out: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else {
        if (c === "\n") line++;
        cell += c;
      }
    } else if (c === '"' && cell === "") {
      quoted = true;
    } else if (c === delimiter) {
      cells.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      cells.push(cell);
      out.push({ cells, line: rowLine });
      cells = [];
      cell = "";
      line++;
      rowLine = line;
    } else {
      cell += c;
    }
  }
  if (cell !== "" || cells.length) {
    cells.push(cell);
    out.push({ cells, line: rowLine });
  }
  return out;
}

// ─── Field converters ───────────────────────────────────────────────────────

const RESIDENCY_NUMBER = /^[234]\d{9}$/;
const pad = (n: number) => String(n).padStart(2, "0");

function isoDate(y: number, m: number, d: number) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  const ok =
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d;
  return ok && y >= 1950 && y <= 2100 ? `${y}-${pad(m)}-${pad(d)}` : null;
}

/**
 * Arrival date → YYYY-MM-DD. Accepts YYYY-MM-DD / YYYY/MM/DD, day-first DD/MM/YYYY (also with
 * "-" or "."; the Saudi / Arabic convention), and Excel serial day numbers (e.g. 46000).
 */
export function parseDate(value: string): string | null {
  const v = value.replace(/\s+/g, "");
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/);
  if (m) return isoDate(+m[1], +m[2], +m[3]);
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return isoDate(+m[3], +m[2], +m[1]);
  if (/^\d{5}$/.test(v)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Number(v) * 86_400_000);
    return isoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  return null;
}

function parseResidence(
  value: string,
): StudentImportRow["residenceStatus"] | null {
  const k = headerKey(value);
  if (
    ["insidesakan", "inside", "in", "داخل", "داخلالسكن", "نعم", "yes"].includes(
      k,
    )
  )
    return "INSIDE_SAKAN";
  if (
    [
      "outsidesakan",
      "outside",
      "out",
      "خارج",
      "خارجالسكن",
      "لا",
      "no",
    ].includes(k)
  )
    return "OUTSIDE_SAKAN";
  return null;
}

/** Excel turns long numbers into "9.66501E+11" and loses digits; that value can't be recovered. */
const SCIENTIFIC = /^\d+(\.\d+)?e\+?\d+$/i;

// ─── Conversion ─────────────────────────────────────────────────────────────

/**
 * CSV text → cleaned rows plus skipped rows and warnings. Throws (with a readable message)
 * only when the file itself is unusable: empty, or required columns missing from the header.
 */
export function convertStudentsCsv(text: string): ImportResult {
  const table = parseCsv(text).filter((r) =>
    r.cells.some((c) => cleanText(c) !== ""),
  );
  if (table.length < 2) throw new Error("The file has no data rows.");

  const [header, ...body] = table;
  const columns = header.cells.map(
    (h) => HEADER_LOOKUP.get(headerKey(h)) ?? null,
  );
  const ignoredColumns = header.cells
    .filter((h, i) => !columns[i] && cleanText(h))
    .map(cleanText);
  const missing = REQUIRED_FIELDS.filter((f) => !columns.includes(f));
  if (missing.length) {
    throw new Error(
      `Missing required column(s): ${missing.map((f) => LABEL[f]).join(", ")}.`,
    );
  }

  const result: ImportResult = {
    rows: [],
    lines: [],
    skipped: [],
    warnings: [],
    ignoredColumns,
  };
  const seen: Partial<Record<Field, Map<string, number>>> = {};

  for (const { cells, line } of body) {
    const raw: Partial<Record<Field, string>> = {};
    columns.forEach((field, i) => {
      const v = cleanText(cells[i] ?? "");
      if (field && v && raw[field] === undefined) raw[field] = v;
    });

    const reasons: string[] = [];
    const notes: string[] = [];
    const row: Partial<StudentImportRow> = {};

    for (const f of REQUIRED_FIELDS)
      if (!raw[f]) reasons.push(`${LABEL[f]} is missing`);

    if (raw.arabicName) row.arabicName = raw.arabicName;
    if (raw.englishName) row.englishName = raw.englishName;
    if (raw.nationality) row.nationality = raw.nationality;

    if (raw.universityId) {
      const id = normalizeUniversityId(raw.universityId.replace(/\s+/g, ""));
      if (isValidUniversityId(id)) row.universityId = id;
      else
        reasons.push(
          `University ID "${raw.universityId}" ${UNIVERSITY_ID_ERROR}`,
        );
    }
    if (raw.phone) {
      if (SCIENTIFIC.test(raw.phone)) {
        reasons.push(
          `Phone "${raw.phone}" was shortened by Excel; format the column as text`,
        );
      } else {
        const phone = raw.phone.replace(/[\s\-().]/g, "");
        if (/^\+?\d{6,15}$/.test(phone)) row.phone = phone;
        else reasons.push(`Phone "${raw.phone}" is not a phone number`);
      }
    }
    if (raw.passportNumber) {
      const passport = raw.passportNumber.replace(/[\s-]/g, "").toUpperCase();
      if (/^[A-Z0-9]{5,20}$/.test(passport)) row.passportNumber = passport;
      else
        reasons.push(
          `Passport number "${raw.passportNumber}" has invalid characters`,
        );
    }
    if (raw.residencyNumber) {
      const residency = raw.residencyNumber.replace(/[\s-]/g, "");
      if (SCIENTIFIC.test(residency)) {
        reasons.push(
          `Residency number "${raw.residencyNumber}" was shortened by Excel; format the column as text`,
        );
      } else if (RESIDENCY_NUMBER.test(residency))
        row.residencyNumber = residency;
      else
        reasons.push(
          `Residency number "${raw.residencyNumber}" must be 10 digits starting with 2, 3 or 4`,
        );
    }

    // Optional values: an unreadable one is dropped (with a warning), the row is kept.
    if (raw.arrivalDate) {
      const date = parseDate(raw.arrivalDate);
      if (date) row.arrivalDate = date;
      else
        notes.push(
          `Arrival date "${raw.arrivalDate}" not understood; left empty`,
        );
    }
    if (raw.roomNumber) row.roomNumber = raw.roomNumber;
    if (raw.residenceStatus) {
      const status = parseResidence(raw.residenceStatus);
      if (status) row.residenceStatus = status;
      else
        notes.push(
          `Residence status "${raw.residenceStatus}" not understood; defaulting to inside the dorm`,
        );
    }
    if (raw.password) {
      if (raw.password.length >= 8 && raw.password.length <= 128)
        row.password = raw.password;
      else
        notes.push(
          "Password shorter than 8 characters ignored; the university ID will be used",
        );
    }

    // The same student twice in one file: keep the first, skip the repeats.
    if (!reasons.length) {
      for (const f of [
        "universityId",
        "passportNumber",
        "residencyNumber",
      ] as const) {
        const v = row[f]!;
        const firstLine = (seen[f] ??= new Map()).get(v);
        const shown = f === "universityId" ? `S${v}` : v;
        if (firstLine !== undefined)
          reasons.push(`${LABEL[f]} ${shown} repeats line ${firstLine}`);
      }
    }

    const universityId = row.universityId
      ? `S${row.universityId}`
      : (raw.universityId ?? null);
    if (reasons.length) {
      result.skipped.push({ line, universityId, reasons });
      continue;
    }
    for (const f of [
      "universityId",
      "passportNumber",
      "residencyNumber",
    ] as const) {
      seen[f]!.set(row[f]!, line);
    }
    if (notes.length)
      result.warnings.push({ line, universityId, reasons: notes });
    result.rows.push(row as StudentImportRow);
    result.lines.push(line);
  }
  return result;
}

/** A CSV template with the registration-sheet headers (UTF-8 BOM so Excel shows Arabic). */
export function studentsCsvTemplate() {
  return "﻿" + TEMPLATE_HEADERS.map(([, h]) => h).join(",") + "\r\n";
}
