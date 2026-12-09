import ExcelJS from "exceljs";
import { buildMultiSheetExcelBuffer, type ExcelSheetSpec } from "@/lib/excel";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  buildCalendarDedupKey,
  CALENDAR_TRANSPORT_ACTIONS,
  calendarBulkImportRowSchema,
  type AcademicCalendarCategoryValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";

export const MAX_CALENDAR_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CALENDAR_IMPORT_ROWS = 1000;

export interface AcademicTermMatchLike {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
}

export interface ParsedCalendarImportRow {
  rowNumber: number;
  academicYear: string;
  termId: string | null;
  termName: string | null;
  dedupKey: string;
  category: AcademicCalendarCategoryValue;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  resumeDate: string | null; // YYYY-MM-DD
  location: string | null;
  hijriLabel: string | null;
  suggestedTransportAction: CalendarTransportActionValue;
  actionUrl: string | null;
  actionLabelEn: string | null;
  actionLabelAr: string | null;
  isPublished: boolean;
}

export type CalendarImportPreviewAction = "CREATE" | "UPDATE";

export interface ClassifiedCalendarImportRow extends ParsedCalendarImportRow {
  action: CalendarImportPreviewAction;
}

export interface CalendarImportRowError {
  rowNumber: number;
  title?: string;
  message: string;
}

export interface ParseCalendarUploadResult {
  validRows: ParsedCalendarImportRow[];
  errors: CalendarImportRowError[];
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    byCategory: Record<AcademicCalendarCategoryValue, number>;
    newCount?: number;
    updateCount?: number;
  };
}

function emptyCategoryCounts(): Record<AcademicCalendarCategoryValue, number> {
  return {
    HOLIDAY: 0,
    DEADLINE: 0,
    EXAM_PERIOD: 0,
    MILESTONE: 0,
    DORM_EVENT: 0,
  };
}

/**
 * Classifies validated calendar import rows as `"CREATE"` or `"UPDATE"` against existing
 * `(academicYear, dedupKey)` keys in the database.
 */
export function classifyCalendarImportPreview<
  T extends { academicYear: string; dedupKey: string },
>(
  validRows: readonly T[],
  existingKeys: ReadonlySet<string>,
): {
  rows: Array<T & { action: CalendarImportPreviewAction }>;
  newCount: number;
  updateCount: number;
} {
  let newCount = 0;
  let updateCount = 0;
  const rows = validRows.map((row) => {
    const key = `${row.academicYear}|${row.dedupKey}`;
    const action: CalendarImportPreviewAction = existingKeys.has(key) ? "UPDATE" : "CREATE";
    if (action === "UPDATE") updateCount++;
    else newCount++;
    return { ...row, action };
  });
  return { rows, newCount, updateCount };
}

// ─── Template Workbook Generator (15 Canonical Columns) ─────────────────────

export async function buildCalendarTemplateWorkbook(
  lang: "en" | "ar" = "en",
): Promise<Uint8Array> {
  const isAr = lang === "ar";

  const sampleRows: Record<string, unknown>[] = [
    {
      academicYear: "1448",
      termName: "",
      category: "HOLIDAY",
      titleEn: "Autumn Break",
      titleAr: "إجازة الخريف",
      descriptionEn: "Mid-semester autumn holiday for all UoH colleges.",
      descriptionAr: "إجازة منتصف الفصل الدراسي الأول لجميع كليات الجامعة.",
      startDate: "2026-11-22",
      endDate: "2026-11-26",
      resumeDate: "2026-11-29",
      location: "",
      suggestedTransportAction: "ENABLE_BREAK_MODE",
      actionUrl: "",
      actionLabelEn: "",
      actionLabelAr: "",
    },
    {
      academicYear: "1448",
      termName: "",
      category: "DEADLINE",
      titleEn: "Course Withdrawal Window",
      titleAr: "فترة الانسحاب من المقرر",
      descriptionEn: "Last window to submit course withdrawal requests via Banner SSB.",
      descriptionAr: "الفترة المتاحة لتقديم طلبات الانسحاب من المقرر عبر البوابة الأكاديمية.",
      startDate: "2026-10-18",
      endDate: "2026-10-29",
      resumeDate: "",
      location: "",
      suggestedTransportAction: "NONE",
      actionUrl: "https://www.uoh.edu.sa",
      actionLabelEn: "Open UoH Portal",
      actionLabelAr: "فتح بوابة الجامعة",
    },
    {
      academicYear: "1448",
      termName: "",
      category: "DORM_EVENT",
      titleEn: "Dormitory Sports Day",
      titleAr: "اليوم الرياضي للسكن الجامعي",
      descriptionEn: "Annual Student Affairs dormitory tournament and community gathering.",
      descriptionAr: "الفعالية الرياضية السنوية لطلاب السكن الجامعي بإشراف شؤون الطلاب.",
      startDate: "2026-11-05",
      endDate: "2026-11-05",
      resumeDate: "",
      location: "UoH Sports Complex",
      suggestedTransportAction: "NONE",
      actionUrl: "/forms",
      actionLabelEn: "Register Now",
      actionLabelAr: "سجّل الآن",
    },
  ];

  const guideRows: Record<string, unknown>[] = [
    {
      column: "academicYear",
      required: isAr ? "نعم" : "Yes",
      format: "1448",
      notes: isAr
        ? "السنة الأكاديمية الهجرية أو الميلادية (مثال: 1448)."
        : "Academic year label (e.g. 1448).",
    },
    {
      column: "termName",
      required: isAr ? "لا (اختياري)" : "No (optional)",
      format: "Term code or name",
      notes: isAr
        ? "يُطابق تلقائياً مع الفصل الدراسي في النظام إن وُجد."
        : "Optional; auto-matched against configured AcademicTerm code/name.",
    },
    {
      column: "category",
      required: isAr ? "نعم" : "Yes",
      format: "HOLIDAY | DEADLINE | EXAM_PERIOD | MILESTONE | DORM_EVENT",
      notes: isAr
        ? "تصنيف الحدث في التقويم الأكاديمي."
        : "Event category for color-coding and filtering.",
    },
    {
      column: "titleEn / titleAr",
      required: isAr ? "نعم" : "Yes",
      format: "Text (max 200)",
      notes: isAr
        ? "عنوان الحدث بالإنجليزية والعربية."
        : "Event title in English and Arabic.",
    },
    {
      column: "startDate / endDate",
      required: isAr ? "نعم / اختياري" : "Yes / Optional",
      format: "YYYY-MM-DD (or DD/MM/YYYY)",
      notes: isAr
        ? "تاريخ البداية والنهاية (يجب أن يكون endDate >= startDate)."
        : "Start and end Gregorian dates (endDate defaults to startDate; must be >= startDate).",
    },
    {
      column: "resumeDate",
      required: isAr ? "لا (اختياري)" : "No (optional)",
      format: "YYYY-MM-DD",
      notes: isAr
        ? "تاريخ استئناف الدراسة بعد الإجازات الطويلة لحساب العد التنازلي."
        : "Optional classes resume date for long breaks (must be >= endDate).",
    },
    {
      column: "suggestedTransportAction",
      required: isAr ? "لا (افتراضي NONE)" : "No (default NONE)",
      format: "NONE | SUSPEND_DAY | ENABLE_EXAM_MODE | ENABLE_BREAK_MODE | RESUME_REGULAR",
      notes: isAr
        ? "إجراء مقترح لإدارة الحافلات قبل الحدث بيومين."
        : "Optional transport automation suggestion surfaced to admins before the event.",
    },
    {
      column: "actionUrl",
      required: isAr ? "لا (اختياري)" : "No (optional)",
      format: "/path or https://...",
      notes: isAr
        ? "رابط داخلي يبدأ بـ / أو رابط https:// آمن فقط."
        : "Must be an internal path starting with '/' or a valid https:// URL.",
    },
  ];

  const sheets: ExcelSheetSpec<Record<string, unknown>>[] = [
    {
      sheetName: "Academic Calendar",
      rtl: false,
      columns: [
        { header: "academicYear", value: (r) => r.academicYear, dir: "ltr", minWidth: 14 },
        { header: "termName", value: (r) => r.termName, minWidth: 18 },
        { header: "category", value: (r) => r.category, dir: "ltr", minWidth: 15 },
        { header: "titleEn", value: (r) => r.titleEn, dir: "ltr", minWidth: 28 },
        { header: "titleAr", value: (r) => r.titleAr, dir: "rtl", minWidth: 28 },
        { header: "descriptionEn", value: (r) => r.descriptionEn, dir: "ltr", minWidth: 34 },
        { header: "descriptionAr", value: (r) => r.descriptionAr, dir: "rtl", minWidth: 34 },
        { header: "startDate", value: (r) => r.startDate, dir: "ltr", minWidth: 14 },
        { header: "endDate", value: (r) => r.endDate, dir: "ltr", minWidth: 14 },
        { header: "resumeDate", value: (r) => r.resumeDate, dir: "ltr", minWidth: 14 },
        { header: "location", value: (r) => r.location, minWidth: 22 },
        {
          header: "suggestedTransportAction",
          value: (r) => r.suggestedTransportAction,
          dir: "ltr",
          minWidth: 24,
        },
        { header: "actionUrl", value: (r) => r.actionUrl, dir: "ltr", minWidth: 26 },
        { header: "actionLabelEn", value: (r) => r.actionLabelEn, dir: "ltr", minWidth: 18 },
        { header: "actionLabelAr", value: (r) => r.actionLabelAr, dir: "rtl", minWidth: 18 },
      ],
      rows: sampleRows,
    },
    {
      sheetName: isAr ? "إرشادات" : "Instructions",
      rtl: isAr,
      columns: [
        { header: isAr ? "العمود" : "Column", value: (r) => r.column, dir: "ltr", minWidth: 24 },
        { header: isAr ? "إلزامي" : "Required", value: (r) => r.required, minWidth: 18 },
        { header: isAr ? "الصيغة" : "Format", value: (r) => r.format, dir: "ltr", minWidth: 36 },
        { header: isAr ? "ملاحظات" : "Notes", value: (r) => r.notes, minWidth: 44 },
      ],
      rows: guideRows,
    },
  ];

  return buildMultiSheetExcelBuffer(sheets);
}

// ─── Header Normalization & Flexible Coercion ───────────────────────────────

type CanonicalCalendarField =
  | "academicYear"
  | "termName"
  | "category"
  | "titleEn"
  | "titleAr"
  | "descriptionEn"
  | "descriptionAr"
  | "startDate"
  | "endDate"
  | "resumeDate"
  | "location"
  | "hijriLabel"
  | "suggestedTransportAction"
  | "actionUrl"
  | "actionLabelEn"
  | "actionLabelAr";

const HEADER_ALIASES: Record<string, CanonicalCalendarField> = {
  academicyear: "academicYear",
  year: "academicYear",
  hijriyear: "academicYear",
  termname: "termName",
  term: "termName",
  termcode: "termName",
  semester: "termName",
  category: "category",
  type: "category",
  eventtype: "category",
  titleen: "titleEn",
  title: "titleEn",
  eventen: "titleEn",
  nameen: "titleEn",
  titlear: "titleAr",
  eventar: "titleAr",
  namear: "titleAr",
  descriptionen: "descriptionEn",
  description: "descriptionEn",
  notes: "descriptionEn",
  descriptionar: "descriptionAr",
  startdate: "startDate",
  start: "startDate",
  date: "startDate",
  from: "startDate",
  enddate: "endDate",
  end: "endDate",
  to: "endDate",
  resumedate: "resumeDate",
  resume: "resumeDate",
  classesresume: "resumeDate",
  location: "location",
  venue: "location",
  place: "location",
  hijrilabel: "hijriLabel",
  hijridate: "hijriLabel",
  hijri: "hijriLabel",
  suggestedtransportaction: "suggestedTransportAction",
  transportaction: "suggestedTransportAction",
  transport: "suggestedTransportAction",
  actionurl: "actionUrl",
  url: "actionUrl",
  link: "actionUrl",
  actionlabelen: "actionLabelEn",
  actionlabel: "actionLabelEn",
  actionlabelar: "actionLabelAr",
};

function normalizeHeaderName(raw: string): CanonicalCalendarField | null {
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

function normalizeArabicDigits(str: string): string {
  return str.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function parseFlexibleCalendarDate(raw: unknown): string | null {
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

  const str = normalizeArabicDigits(String(val ?? "").trim());
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(str);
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
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(str);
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

function parseCategory(raw: unknown): AcademicCalendarCategoryValue | null {
  const s = String(coerceCellToRaw(raw) ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (!s) return null;
  if ((ACADEMIC_CALENDAR_CATEGORIES as readonly string[]).includes(s)) {
    return s as AcademicCalendarCategoryValue;
  }
  if (s === "BREAK" || s === "VACATION" || s === "إجازة") return "HOLIDAY";
  if (s === "EXAM" || s === "EXAMS" || s === "اختبارات") return "EXAM_PERIOD";
  if (s === "DORM" || s === "EVENT" || s === "فعالية") return "DORM_EVENT";
  if (s === "ACADEMIC" || s === "مهلة") return "DEADLINE";
  return null;
}

function parseTransportAction(raw: unknown): CalendarTransportActionValue | null {
  const s = String(coerceCellToRaw(raw) ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (!s) return "NONE";
  if ((CALENDAR_TRANSPORT_ACTIONS as readonly string[]).includes(s)) {
    return s as CalendarTransportActionValue;
  }
  return null;
}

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

function matchTermByName(
  termName: string | null,
  terms: readonly AcademicTermMatchLike[],
): AcademicTermMatchLike | null {
  if (!termName) return null;
  const needle = termName.trim().toLowerCase();
  if (!needle) return null;
  return (
    terms.find(
      (t) =>
        t.code.trim().toLowerCase() === needle ||
        t.nameEn.trim().toLowerCase() === needle ||
        t.nameAr.trim().toLowerCase() === needle,
    ) ?? null
  );
}

// ─── Upload Parser (.xlsx & .csv) ───────────────────────────────────────────

export async function parseCalendarUpload(
  buffer: Uint8Array,
  filename: string,
  terms: readonly AcademicTermMatchLike[] = [],
): Promise<ParseCalendarUploadResult> {
  const emptyError = (message: string, totalRows = 0): ParseCalendarUploadResult => ({
    validRows: [],
    errors: [{ rowNumber: 1, message }],
    summary: {
      totalRows,
      validCount: 0,
      errorCount: 1,
      byCategory: emptyCategoryCounts(),
    },
  });

  if (buffer.byteLength === 0) {
    return emptyError("Uploaded file is empty");
  }
  if (buffer.byteLength > MAX_CALENDAR_IMPORT_BYTES) {
    return emptyError("File exceeds maximum size of 5 MB");
  }

  const lowerName = filename.trim().toLowerCase();
  const isCsv = lowerName.endsWith(".csv");
  const isXlsx = lowerName.endsWith(".xlsx");
  if (!isCsv && !isXlsx) {
    return emptyError("Only .xlsx and .csv files are supported");
  }

  let rawGrid: Array<{ rowNumber: number; cells: unknown[] }> = [];

  if (isCsv) {
    const text = new TextDecoder("utf-8").decode(buffer);
    const csvRows = parseCsvRows(text);
    rawGrid = csvRows.map((cells, idx) => ({ rowNumber: idx + 1, cells }));
  } else {
    try {
      const workbook = new ExcelJS.Workbook();
      const arrayBuf = buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ) as ArrayBuffer;
      await workbook.xlsx.load(arrayBuf);
      const sheet = workbook.worksheets[0];
      if (!sheet) {
        return emptyError("Workbook contains no worksheets");
      }
      sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
        if (vals.some((v) => String(coerceCellToRaw(v) ?? "").trim().length > 0)) {
          rawGrid.push({ rowNumber, cells: vals });
        }
      });
    } catch {
      return emptyError("Unable to read .xlsx file — check file format");
    }
  }

  if (rawGrid.length < 2) {
    return emptyError("File must contain a header row and at least one data row");
  }

  const headerRow = rawGrid[0];
  const colIndexByField = new Map<CanonicalCalendarField, number>();
  headerRow.cells.forEach((cell, idx) => {
    const field = normalizeHeaderName(String(coerceCellToRaw(cell) ?? ""));
    if (field && !colIndexByField.has(field)) {
      colIndexByField.set(field, idx);
    }
  });

  const requiredHeaders: CanonicalCalendarField[] = [
    "academicYear",
    "category",
    "titleEn",
    "titleAr",
    "startDate",
  ];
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
        byCategory: emptyCategoryCounts(),
      },
    };
  }

  const dataRows = rawGrid.slice(1);
  if (dataRows.length > MAX_CALENDAR_IMPORT_ROWS) {
    return emptyError(
      `File exceeds maximum limit of ${MAX_CALENDAR_IMPORT_ROWS} rows`,
      dataRows.length,
    );
  }

  const seenKeys = new Map<string, number>();
  const validRows: ParsedCalendarImportRow[] = [];
  const errors: CalendarImportRowError[] = [];
  const byCategory = emptyCategoryCounts();

  const getCell = (cells: unknown[], field: CanonicalCalendarField): unknown => {
    const idx = colIndexByField.get(field);
    return idx !== undefined ? cells[idx] : undefined;
  };

  for (const { rowNumber, cells } of dataRows) {
    const academicYear = normalizeArabicDigits(
      String(coerceCellToRaw(getCell(cells, "academicYear")) ?? "").trim(),
    );
    const termName = String(coerceCellToRaw(getCell(cells, "termName")) ?? "").trim() || null;
    const rawCategory = getCell(cells, "category");
    const titleEn = String(coerceCellToRaw(getCell(cells, "titleEn")) ?? "").trim();
    const titleAr = String(coerceCellToRaw(getCell(cells, "titleAr")) ?? "").trim();
    const rawStart = getCell(cells, "startDate");
    const rawEnd = getCell(cells, "endDate");
    const rawResume = getCell(cells, "resumeDate");
    const rawTransport = getCell(cells, "suggestedTransportAction");

    const parsedCategory = parseCategory(rawCategory);
    const parsedStart = parseFlexibleCalendarDate(rawStart);
    const hasEndValue = String(coerceCellToRaw(rawEnd) ?? "").trim().length > 0;
    const parsedEnd = hasEndValue ? parseFlexibleCalendarDate(rawEnd) : parsedStart;
    const hasResumeValue = String(coerceCellToRaw(rawResume) ?? "").trim().length > 0;
    const parsedResume = hasResumeValue ? parseFlexibleCalendarDate(rawResume) : null;
    const parsedTransport = parseTransportAction(rawTransport);

    const rowIssues: string[] = [];
    if (!academicYear) rowIssues.push("academicYear is required");
    if (!parsedCategory) {
      rowIssues.push(
        `invalid category "${String(coerceCellToRaw(rawCategory) ?? "")}" (use HOLIDAY, DEADLINE, EXAM_PERIOD, MILESTONE, or DORM_EVENT)`,
      );
    }
    if (!titleEn) rowIssues.push("titleEn is required");
    if (!titleAr) rowIssues.push("titleAr is required");
    if (!parsedStart) {
      rowIssues.push(`invalid startDate "${String(coerceCellToRaw(rawStart) ?? "")}"`);
    }
    if (hasEndValue && !parsedEnd) {
      rowIssues.push(`invalid endDate "${String(coerceCellToRaw(rawEnd) ?? "")}"`);
    }
    if (hasResumeValue && !parsedResume) {
      rowIssues.push(`invalid resumeDate "${String(coerceCellToRaw(rawResume) ?? "")}"`);
    }
    if (!parsedTransport) {
      rowIssues.push(
        `invalid suggestedTransportAction "${String(coerceCellToRaw(rawTransport) ?? "")}"`,
      );
    }

    if (rowIssues.length > 0) {
      errors.push({
        rowNumber,
        ...(titleEn || titleAr ? { title: titleEn || titleAr } : {}),
        message: rowIssues.join("; "),
      });
      continue;
    }

    const matchedTerm = matchTermByName(termName, terms);

    const candidate = {
      academicYear,
      termId: matchedTerm?.id ?? null,
      termName,
      category: parsedCategory!,
      titleEn,
      titleAr,
      descriptionEn: String(coerceCellToRaw(getCell(cells, "descriptionEn")) ?? "").trim() || null,
      descriptionAr: String(coerceCellToRaw(getCell(cells, "descriptionAr")) ?? "").trim() || null,
      startDate: parsedStart!,
      endDate: parsedEnd!,
      resumeDate: parsedResume,
      location: String(coerceCellToRaw(getCell(cells, "location")) ?? "").trim() || null,
      hijriLabel: String(coerceCellToRaw(getCell(cells, "hijriLabel")) ?? "").trim() || null,
      suggestedTransportAction: parsedTransport!,
      actionUrl: String(coerceCellToRaw(getCell(cells, "actionUrl")) ?? "").trim() || null,
      actionLabelEn: String(coerceCellToRaw(getCell(cells, "actionLabelEn")) ?? "").trim() || null,
      actionLabelAr: String(coerceCellToRaw(getCell(cells, "actionLabelAr")) ?? "").trim() || null,
      isPublished: true,
    };

    const validated = calendarBulkImportRowSchema.safeParse(candidate);
    if (!validated.success) {
      errors.push({
        rowNumber,
        title: titleEn || titleAr,
        message: validated.error.issues
          .map((i) => `${i.path.join(".") || "row"}: ${i.message}`)
          .join("; "),
      });
      continue;
    }

    const dedupKey = buildCalendarDedupKey({
      startDate: validated.data.startDate,
      category: validated.data.category,
      titleEn: validated.data.titleEn,
      titleAr: validated.data.titleAr,
    });

    const compositeKey = `${validated.data.academicYear}|${dedupKey}`;
    const prevRow = seenKeys.get(compositeKey);
    if (prevRow !== undefined) {
      errors.push({
        rowNumber,
        title: validated.data.titleEn,
        message: `Duplicate event (${validated.data.startDate}, ${validated.data.titleEn}) already seen on row ${prevRow}`,
      });
      continue;
    }
    seenKeys.set(compositeKey, rowNumber);

    byCategory[validated.data.category]++;

    validRows.push({
      rowNumber,
      academicYear: validated.data.academicYear,
      termId: validated.data.termId ?? null,
      termName: validated.data.termName ?? null,
      dedupKey,
      category: validated.data.category,
      titleEn: validated.data.titleEn,
      titleAr: validated.data.titleAr,
      descriptionEn: validated.data.descriptionEn ?? null,
      descriptionAr: validated.data.descriptionAr ?? null,
      startDate: validated.data.startDate,
      endDate: validated.data.endDate,
      resumeDate: validated.data.resumeDate ?? null,
      location: validated.data.location ?? null,
      hijriLabel: validated.data.hijriLabel ?? null,
      suggestedTransportAction: validated.data.suggestedTransportAction,
      actionUrl: validated.data.actionUrl ?? null,
      actionLabelEn: validated.data.actionLabelEn ?? null,
      actionLabelAr: validated.data.actionLabelAr ?? null,
      isPublished: validated.data.isPublished,
    });
  }

  return {
    validRows,
    errors,
    summary: {
      totalRows: dataRows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      byCategory,
    },
  };
}
