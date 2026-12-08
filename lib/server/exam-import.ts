import ExcelJS from "exceljs";
import { formatMinuteTo24h } from "@/lib/schedule/time";
import {
  examBulkImportRowSchema,
  formatCourseCodeDisplay,
  normalizeCourseCode,
  type ExamSlotTypeValue,
} from "@/lib/schedule/exam-validation";
import type { TransportZoneLike } from "@/lib/schedule/transport-config-validation";
import { buildMultiSheetExcelBuffer, type ExcelSheetSpec } from "@/lib/excel";

export const MAX_EXAM_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXAM_IMPORT_ROWS = 2000;

export interface ParsedExamImportRow {
  rowNumber: number;
  normalizedCourseCode: string;
  courseCode: string;
  courseNameEn: string | null;
  courseNameAr: string | null;
  faculty: string | null;
  slotType: ExamSlotTypeValue;
  examDate: string; // YYYY-MM-DD
  startMinute: number;
  endMinute: number;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  building: string | null;
  room: string | null;
  zoneCode: string | null;
  zoneId: string | null;
  notes: string | null;
}

export type ExamImportPreviewAction = "CREATE" | "UPDATE";

export interface ClassifiedExamImportRow extends ParsedExamImportRow {
  action: ExamImportPreviewAction;
}

export interface ExamImportRowError {
  rowNumber: number;
  courseCode?: string;
  message: string;
}

export interface ParseExamMasterUploadResult {
  validRows: ParsedExamImportRow[];
  errors: ExamImportRowError[];
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    regularCount: number;
    taarudhCount: number;
    onlineCount: number;
    newCount?: number;
    updateCount?: number;
  };
}

export interface ClassifiedExamImportPreview {
  rows: ClassifiedExamImportRow[];
  newCount: number;
  updateCount: number;
}

/**
 * Classifies each validated import row as `"CREATE"` or `"UPDATE"` against existing
 * `(normalizedCourseCode, slotType)` keys for the target academic term.
 */
export function classifyExamImportPreview<
  T extends { normalizedCourseCode: string; slotType: ExamSlotTypeValue },
>(
  validRows: readonly T[],
  existingKeys: ReadonlySet<string>,
): { rows: Array<T & { action: ExamImportPreviewAction }>; newCount: number; updateCount: number } {
  let newCount = 0;
  let updateCount = 0;
  const rows = validRows.map((row) => {
    const key = `${row.normalizedCourseCode}|${row.slotType}`;
    const action: ExamImportPreviewAction = existingKeys.has(key) ? "UPDATE" : "CREATE";
    if (action === "UPDATE") updateCount++;
    else newCount++;
    return { ...row, action };
  });
  return { rows, newCount, updateCount };
}

// ─── Template Workbook Generator ────────────────────────────────────────────

export async function buildExamMasterTemplateWorkbook(
  lang: "en" | "ar" = "en",
): Promise<Uint8Array> {
  const isAr = lang === "ar";

  const sampleRows: Record<string, unknown>[] = [
    {
      courseCode: "SHAR 203",
      courseNameEn: "Fiqh of Worship (3)",
      courseNameAr: "فقه العبادات (3)",
      faculty: "Shariah & Law",
      slotType: "REGULAR",
      examDate: "2027-01-04",
      startTime: "13:00",
      endTime: "15:00",
      isOnline: "FALSE",
      building: "Shariah Male",
      room: "247",
      zoneCode: "SHARIAH_ADAB",
      notes: "",
    },
    {
      courseCode: "IC 111",
      courseNameEn: "Islamic Culture",
      courseNameAr: "الثقافة الإسلامية",
      faculty: "General Preparation",
      slotType: "REGULAR",
      examDate: "2026-12-27",
      startTime: "09:00",
      endTime: "11:00",
      isOnline: "TRUE",
      building: "Online - Blackboard",
      room: "",
      zoneCode: "",
      notes: "Remote exam via Blackboard",
    },
    {
      courseCode: "SHAR 203",
      courseNameEn: "Fiqh of Worship (3)",
      courseNameAr: "فقه العبادات (3)",
      faculty: "Shariah & Law",
      slotType: "TAARUDH",
      examDate: "2026-12-16",
      startTime: "10:00",
      endTime: "12:00",
      isOnline: "FALSE",
      building: "Shariah Male",
      room: "146",
      zoneCode: "SHARIAH_ADAB",
      notes: "Conflict (Ta'arudh) exam slot",
    },
  ];

  const guideRows: Record<string, unknown>[] = [
    {
      column: "courseCode",
      required: isAr ? "نعم" : "Yes",
      format: "SHAR 203 / LAW 245",
      notes: isAr
        ? "رمز المقرر (تُحذف المسافات والشرطات تلقائياً للمطابقة مع جداول الطلاب)."
        : "Course code (spaces/hyphens are ignored when matching student schedules).",
    },
    {
      column: "slotType",
      required: isAr ? "لا (افتراضي REGULAR)" : "No (default REGULAR)",
      format: "REGULAR | TAARUDH",
      notes: isAr
        ? "REGULAR للاختبار الرسمي، وTAARUDH لموعد اختبار التعارض البديل."
        : "Use REGULAR for main exam slot, TAARUDH for official conflict exam slot.",
    },
    {
      column: "examDate",
      required: isAr ? "نعم" : "Yes",
      format: "YYYY-MM-DD (or DD/MM/YYYY)",
      notes: isAr
        ? "تاريخ الاختبار الميلادي (مثال: 2027-01-04)."
        : "Gregorian exam date (e.g. 2027-01-04).",
    },
    {
      column: "startTime / endTime",
      required: isAr ? "نعم" : "Yes",
      format: "HH:MM (24h, e.g. 09:00 / 13:00)",
      notes: isAr
        ? "الفترة الأولى < 12:00 (09:00–11:00)، الفترة الثانية ≥ 12:00 (13:00–15:00)."
        : "Session 1 starts < 12:00 (09:00–11:00), Session 2 starts >= 12:00 (13:00–15:00).",
    },
    {
      column: "isOnline",
      required: isAr ? "لا (افتراضي FALSE)" : "No (default FALSE)",
      format: "TRUE | FALSE",
      notes: isAr
        ? "اختر TRUE للاختبارات عن بُعد (تُستبعد تلقائياً من احتياج الحافلات)."
        : "Set TRUE for online/Blackboard exams (excluded from dorm bus seats).",
    },
    {
      column: "zoneCode",
      required: isAr ? "لا (تلقائي حسب المبنى)" : "No (auto from building)",
      format: "SHARIAH_ADAB | MADINAH_JAMIYYAH",
      notes: isAr
        ? "اختياري — إن تُرك فارغاً يُحدد تلقائياً من اسم المبنى."
        : "Optional explicit zone override; leave blank to resolve from building aliases.",
    },
  ];

  const sheets: ExcelSheetSpec<Record<string, unknown>>[] = [
    {
      sheetName: "Exam Master",
      rtl: false,
      columns: [
        { header: "courseCode", value: (r) => r.courseCode, dir: "ltr", minWidth: 14 },
        { header: "courseNameEn", value: (r) => r.courseNameEn, dir: "ltr", minWidth: 24 },
        { header: "courseNameAr", value: (r) => r.courseNameAr, dir: "rtl", minWidth: 22 },
        { header: "faculty", value: (r) => r.faculty, minWidth: 20 },
        { header: "slotType", value: (r) => r.slotType, dir: "ltr", minWidth: 13 },
        { header: "examDate", value: (r) => r.examDate, dir: "ltr", minWidth: 14 },
        { header: "startTime", value: (r) => r.startTime, dir: "ltr", minWidth: 12 },
        { header: "endTime", value: (r) => r.endTime, dir: "ltr", minWidth: 12 },
        { header: "isOnline", value: (r) => r.isOnline, dir: "ltr", minWidth: 12 },
        { header: "building", value: (r) => r.building, minWidth: 20 },
        { header: "room", value: (r) => r.room, dir: "ltr", minWidth: 12 },
        { header: "zoneCode", value: (r) => r.zoneCode, dir: "ltr", minWidth: 18 },
        { header: "notes", value: (r) => r.notes, minWidth: 26 },
      ],
      rows: sampleRows,
    },
    {
      sheetName: isAr ? "إرشادات" : "Instructions",
      rtl: isAr,
      columns: [
        { header: isAr ? "العمود" : "Column", value: (r) => r.column, dir: "ltr", minWidth: 20 },
        { header: isAr ? "إلزامي" : "Required", value: (r) => r.required, minWidth: 18 },
        { header: isAr ? "الصيغة" : "Format", value: (r) => r.format, dir: "ltr", minWidth: 26 },
        { header: isAr ? "ملاحظات" : "Notes", value: (r) => r.notes, minWidth: 44 },
      ],
      rows: guideRows,
    },
  ];

  return buildMultiSheetExcelBuffer(sheets);
}

// ─── Header Normalization & Flexible Value Coercion ─────────────────────────

type CanonicalField =
  | "courseCode"
  | "courseNameEn"
  | "courseNameAr"
  | "faculty"
  | "slotType"
  | "examDate"
  | "startTime"
  | "endTime"
  | "isOnline"
  | "building"
  | "room"
  | "zoneCode"
  | "notes";

const HEADER_ALIASES: Record<string, CanonicalField> = {
  coursecode: "courseCode",
  code: "courseCode",
  course: "courseCode",
  subjectcode: "courseCode",
  coursenameen: "courseNameEn",
  coursename: "courseNameEn",
  titleen: "courseNameEn",
  title: "courseNameEn",
  nameen: "courseNameEn",
  coursenamear: "courseNameAr",
  titlear: "courseNameAr",
  namear: "courseNameAr",
  faculty: "faculty",
  college: "faculty",
  department: "faculty",
  slottype: "slotType",
  slot: "slotType",
  type: "slotType",
  examtype: "slotType",
  examdate: "examDate",
  date: "examDate",
  starttime: "startTime",
  start: "startTime",
  from: "startTime",
  endtime: "endTime",
  end: "endTime",
  to: "endTime",
  isonline: "isOnline",
  online: "isOnline",
  remote: "isOnline",
  building: "building",
  location: "building",
  room: "room",
  hall: "room",
  zonecode: "zoneCode",
  zone: "zoneCode",
  notes: "notes",
  note: "notes",
  remarks: "notes",
};

function normalizeHeaderName(raw: string): CanonicalField | null {
  const cleaned = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_\-/.]+/g, "");
  return HEADER_ALIASES[cleaned] ?? null;
}

function coerceCellToRaw(val: unknown): unknown {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return val;
  if (typeof val === "object" && val !== null) {
    const obj = val as { text?: unknown; result?: unknown; richText?: Array<{ text?: string }> };
    if (obj.result !== undefined) return coerceCellToRaw(obj.result);
    if (typeof obj.text === "string") return obj.text;
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((r) => r.text ?? "").join("");
    }
  }
  return val;
}

function parseFlexibleExamDate(raw: unknown): string | null {
  const val = coerceCellToRaw(raw);
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = String(val.getUTCFullYear()).padStart(4, "0");
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // Excel serial date number (e.g. 46391)
  if (typeof val === "number" && Number.isFinite(val) && val > 20000 && val < 80000) {
    const epochUtc = Date.UTC(1899, 11, 30);
    const dt = new Date(epochUtc + Math.round(val) * 86400000);
    if (!Number.isNaN(dt.getTime())) {
      const y = String(dt.getUTCFullYear()).padStart(4, "0");
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  const str = String(val ?? "").trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(str);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() + 1 === month &&
      dt.getUTCDate() === day
    ) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() + 1 === month &&
      dt.getUTCDate() === day
    ) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return null;
  }

  return null;
}

function parseFlexibleTimeMinute(raw: unknown): number | null {
  const val = coerceCellToRaw(raw);

  // Excel time stored as Date (1899-12-30T09:00:00Z)
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.getUTCHours() * 60 + val.getUTCMinutes();
  }

  // Excel fraction of day (0 < val < 1, e.g. 0.375 -> 09:00)
  if (typeof val === "number" && Number.isFinite(val)) {
    if (val >= 0 && val < 1) {
      return Math.round(val * 1440);
    }
    // Compact military integer like 900 -> 09:00, 1330 -> 13:30
    const intVal = Math.round(val);
    if (intVal >= 100 && intVal <= 2400) {
      const h = Math.floor(intVal / 100);
      const m = intVal % 100;
      if (h === 24 && m === 0) return 1440;
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    }
    return null;
  }

  const str = String(val ?? "").trim();
  if (!str) return null;

  // 12-hour format: "09:00 AM", "1:00 PM"
  const m12 = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(str);
  if (m12) {
    let h = Number(m12[1]);
    const m = Number(m12[2]);
    const mer = m12[3].toUpperCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    if (mer === "AM") h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
    return h * 60 + m;
  }

  // 24-hour HH:MM or H:MM (optional :SS)
  const m24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(str);
  if (m24) {
    const h = Number(m24[1]);
    const m = Number(m24[2]);
    if (h === 24 && m === 0) return 1440;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
    return null;
  }

  // Compact 3–4 digits: "900" -> 09:00, "1300" -> 13:00
  const compact = /^(\d{3,4})$/.exec(str);
  if (compact) {
    const num = Number(compact[1]);
    const h = Math.floor(num / 100);
    const m = num % 100;
    if (h === 24 && m === 0) return 1440;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
  }

  return null;
}

function parseFlexibleBoolean(raw: unknown): boolean {
  const val = coerceCellToRaw(raw);
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val === 1;
  const s = String(val ?? "")
    .trim()
    .toLowerCase();
  return s === "true" || s === "1" || s === "yes" || s === "y" || s === "online" || s === "نعم";
}

function parseSlotType(raw: unknown): ExamSlotTypeValue | null {
  const s = String(coerceCellToRaw(raw) ?? "")
    .trim()
    .toUpperCase();
  if (!s || s === "REGULAR" || s === "MAIN" || s === "NORMAL" || s === "رسمي") {
    return "REGULAR";
  }
  if (s === "TAARUDH" || s === "CONFLICT" || s === "تعارض") {
    return "TAARUDH";
  }
  return null;
}

// ─── Minimal RFC-4180 CSV Parser (supports quotes, UTF-8 BOM, `,` or `;`) ───

function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "");
  const firstLine = cleaned.split(/\r?\n/, 1)[0] ?? "";
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && cleaned[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim().length > 0)) {
    rows.push(row);
  }
  return rows;
}

// ─── Upload Parser (.xlsx & .csv) ───────────────────────────────────────────

export async function parseExamMasterUpload(
  buffer: Uint8Array,
  filename: string,
  zones: readonly TransportZoneLike[],
): Promise<ParseExamMasterUploadResult> {
  if (buffer.byteLength === 0) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: "Uploaded file is empty" }],
      summary: {
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }
  if (buffer.byteLength > MAX_EXAM_IMPORT_BYTES) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: "File exceeds maximum size of 5 MB" }],
      summary: {
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }

  const lowerName = filename.trim().toLowerCase();
  const isCsv = lowerName.endsWith(".csv");
  const isXlsx = lowerName.endsWith(".xlsx");
  if (!isCsv && !isXlsx) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: "Only .xlsx and .csv files are supported" }],
      summary: {
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }

  let rawGrid: Array<{ rowNumber: number; cells: unknown[] }> = [];

  if (isCsv) {
    const text = new TextDecoder("utf-8").decode(buffer);
    const csvRows = parseCsvRows(text);
    rawGrid = csvRows.map((cells, idx) => ({ rowNumber: idx + 1, cells }));
  } else {
    try {
      const workbook = new ExcelJS.Workbook();
      // Pass a clean ArrayBuffer copy to exceljs
      const arrayBuf = buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ) as ArrayBuffer;
      await workbook.xlsx.load(arrayBuf);
      const sheet = workbook.worksheets[0];
      if (!sheet) {
        return {
          validRows: [],
          errors: [{ rowNumber: 1, message: "Workbook contains no worksheets" }],
          summary: {
            totalRows: 0,
            validCount: 0,
            errorCount: 1,
            regularCount: 0,
            taarudhCount: 0,
            onlineCount: 0,
          },
        };
      }
      sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
        if (vals.some((v) => String(coerceCellToRaw(v) ?? "").trim().length > 0)) {
          rawGrid.push({ rowNumber, cells: vals });
        }
      });
    } catch {
      return {
        validRows: [],
        errors: [{ rowNumber: 1, message: "Unable to read .xlsx file — check file format" }],
        summary: {
          totalRows: 0,
          validCount: 0,
          errorCount: 1,
          regularCount: 0,
          taarudhCount: 0,
          onlineCount: 0,
        },
      };
    }
  }

  if (rawGrid.length < 2) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: "File must contain a header row and at least one data row" }],
      summary: {
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }

  const headerRow = rawGrid[0];
  const colIndexByField = new Map<CanonicalField, number>();
  headerRow.cells.forEach((cell, idx) => {
    const field = normalizeHeaderName(String(coerceCellToRaw(cell) ?? ""));
    if (field && !colIndexByField.has(field)) {
      colIndexByField.set(field, idx);
    }
  });

  const requiredHeaders: CanonicalField[] = ["courseCode", "examDate", "startTime", "endTime"];
  const missingHeaders = requiredHeaders.filter((f) => !colIndexByField.has(f));
  if (missingHeaders.length > 0) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: headerRow.rowNumber,
          message: `Missing required header column(s): ${missingHeaders.join(", ")}`,
        },
      ],
      summary: {
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }

  const dataRows = rawGrid.slice(1);
  if (dataRows.length > MAX_EXAM_IMPORT_ROWS) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          message: `File exceeds maximum limit of ${MAX_EXAM_IMPORT_ROWS} rows`,
        },
      ],
      summary: {
        totalRows: dataRows.length,
        validCount: 0,
        errorCount: 1,
        regularCount: 0,
        taarudhCount: 0,
        onlineCount: 0,
      },
    };
  }

  const zoneByCode = new Map(zones.map((z) => [z.code.toUpperCase(), z]));
  const seenKeys = new Map<string, number>(); // `${normalizedCourseCode}|${slotType}` -> rowNumber

  const validRows: ParsedExamImportRow[] = [];
  const errors: ExamImportRowError[] = [];

  const getCell = (cells: unknown[], field: CanonicalField): unknown => {
    const idx = colIndexByField.get(field);
    return idx !== undefined ? cells[idx] : undefined;
  };

  for (const { rowNumber, cells } of dataRows) {
    const rawCourseCode = String(coerceCellToRaw(getCell(cells, "courseCode")) ?? "").trim();
    const rawDate = getCell(cells, "examDate");
    const rawStart = getCell(cells, "startTime");
    const rawEnd = getCell(cells, "endTime");
    const rawSlot = getCell(cells, "slotType");

    const parsedDate = parseFlexibleExamDate(rawDate);
    const parsedStart = parseFlexibleTimeMinute(rawStart);
    const parsedEnd = parseFlexibleTimeMinute(rawEnd);
    const parsedSlot = parseSlotType(rawSlot);

    const rowIssues: string[] = [];
    if (!rawCourseCode) rowIssues.push("courseCode is required");
    if (!parsedDate) rowIssues.push(`invalid examDate "${String(coerceCellToRaw(rawDate) ?? "")}"`);
    if (parsedStart === null) {
      rowIssues.push(`invalid startTime "${String(coerceCellToRaw(rawStart) ?? "")}"`);
    }
    if (parsedEnd === null) {
      rowIssues.push(`invalid endTime "${String(coerceCellToRaw(rawEnd) ?? "")}"`);
    }
    if (!parsedSlot) {
      rowIssues.push(`invalid slotType "${String(coerceCellToRaw(rawSlot) ?? "")}" (use REGULAR or TAARUDH)`);
    }

    const rawZoneCode = String(coerceCellToRaw(getCell(cells, "zoneCode")) ?? "").trim();
    let matchedZoneId: string | null = null;
    let resolvedZoneCode: string | null = null;
    if (rawZoneCode) {
      const zFound = zoneByCode.get(rawZoneCode.toUpperCase());
      if (!zFound) {
        rowIssues.push(`unknown zoneCode "${rawZoneCode}"`);
      } else {
        matchedZoneId = zFound.id;
        resolvedZoneCode = zFound.code;
      }
    }

    if (rowIssues.length > 0) {
      errors.push({
        rowNumber,
        ...(rawCourseCode ? { courseCode: rawCourseCode } : {}),
        message: rowIssues.join("; "),
      });
      continue;
    }

    const candidate = {
      courseCode: rawCourseCode,
      courseNameEn: String(coerceCellToRaw(getCell(cells, "courseNameEn")) ?? "").trim() || null,
      courseNameAr: String(coerceCellToRaw(getCell(cells, "courseNameAr")) ?? "").trim() || null,
      faculty: String(coerceCellToRaw(getCell(cells, "faculty")) ?? "").trim() || null,
      slotType: parsedSlot!,
      examDate: parsedDate!,
      startMinute: parsedStart!,
      endMinute: parsedEnd!,
      isOnline: parseFlexibleBoolean(getCell(cells, "isOnline")),
      building: String(coerceCellToRaw(getCell(cells, "building")) ?? "").trim() || null,
      room: String(coerceCellToRaw(getCell(cells, "room")) ?? "").trim() || null,
      zoneCode: resolvedZoneCode,
      notes: String(coerceCellToRaw(getCell(cells, "notes")) ?? "").trim() || null,
    };

    const validated = examBulkImportRowSchema.safeParse(candidate);
    if (!validated.success) {
      errors.push({
        rowNumber,
        courseCode: rawCourseCode,
        message: validated.error.issues
          .map((i) => `${i.path.join(".") || "row"}: ${i.message}`)
          .join("; "),
      });
      continue;
    }

    const normCode = normalizeCourseCode(validated.data.courseCode);
    const dedupKey = `${normCode}|${validated.data.slotType}`;
    const prevRow = seenKeys.get(dedupKey);
    if (prevRow !== undefined) {
      errors.push({
        rowNumber,
        courseCode: validated.data.courseCode,
        message: `Duplicate (${normCode}, ${validated.data.slotType}) already seen on row ${prevRow}`,
      });
      continue;
    }
    seenKeys.set(dedupKey, rowNumber);

    validRows.push({
      rowNumber,
      normalizedCourseCode: normCode,
      courseCode: formatCourseCodeDisplay(validated.data.courseCode),
      courseNameEn: validated.data.courseNameEn ?? null,
      courseNameAr: validated.data.courseNameAr ?? null,
      faculty: validated.data.faculty ?? null,
      slotType: validated.data.slotType,
      examDate: validated.data.examDate,
      startMinute: validated.data.startMinute,
      endMinute: validated.data.endMinute,
      startTime: formatMinuteTo24h(validated.data.startMinute),
      endTime: formatMinuteTo24h(validated.data.endMinute),
      isOnline: validated.data.isOnline,
      building: validated.data.building ?? null,
      room: validated.data.room ?? null,
      zoneCode: resolvedZoneCode,
      zoneId: matchedZoneId,
      notes: validated.data.notes ?? null,
    });
  }

  return {
    validRows,
    errors,
    summary: {
      totalRows: dataRows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      regularCount: validRows.filter((r) => r.slotType === "REGULAR").length,
      taarudhCount: validRows.filter((r) => r.slotType === "TAARUDH").length,
      onlineCount: validRows.filter((r) => r.isOnline).length,
    },
  };
}
