export interface ExcelColumnSpec<T> {
  header: string;
  value: (row: T, index: number) => unknown;
  dir?: "rtl" | "ltr";
  align?: "left" | "center" | "right";
  minWidth?: number;
  /** Optional Excel number format applied only when the cell value is a finite number (e.g. "0%", "#,##0"). */
  numFmt?: string;
}

const FORMULA_PREFIX = /^(?:[\s\x00-\x1f]*[=+\-@]|[\t\r\n])/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const MIN_COLUMN_WIDTH = 12;
const MAX_COLUMN_WIDTH = 50;

/** Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on exported string cell values. */
export function sanitizeExcelCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

/**
 * Preserves finite JS numbers as native numeric Excel cells (`data_type = "n"`).
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR) on all string values.
 */
export function sanitizeExcelValue(value: unknown): string | number {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : "";
  }
  const str = String(value);
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

export function hasArabicText(value: string): boolean {
  return ARABIC_RE.test(value);
}

function estimateDisplayLength(value: string | number, numFmt?: string): number {
  if (typeof value === "number") {
    if (numFmt && numFmt.includes("%")) {
      return `${Math.round(value * 100)}%`.length;
    }
    return String(value).length;
  }
  const longestLine = value.split(/\r?\n/).reduce((m, s) => Math.max(m, s.length), 0);
  return hasArabicText(value) ? Math.ceil(longestLine * 1.2) : longestLine;
}

export interface ExcelSheetSpec<T = Record<string, unknown>> {
  sheetName: string;
  columns: ExcelColumnSpec<T>[];
  rows: T[];
  rtl?: boolean;
}

const DATA_CELL_BORDER = {
  top: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  bottom: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  left: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
  right: { style: "thin" as const, color: { argb: "FFE2E8F0" } },
};

const HEADER_CELL_BORDER = {
  top: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin" as const, color: { argb: "FF94A3B8" } },
  left: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  right: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
};

function appendStyledWorksheet<T>(
  workbook: import("exceljs").Workbook,
  opts: ExcelSheetSpec<T>,
) {
  const safeSheetName =
    opts.sheetName
      .replace(/[\\/*?:[\]]/g, " ")
      .trim()
      .slice(0, 31) || "Sheet1";

  const sheet = workbook.addWorksheet(safeSheetName, {
    views: [{ state: "frozen", ySplit: 1, rightToLeft: Boolean(opts.rtl) }],
  });

  // Determine per-column RTL & initial widths from sanitized headers
  const headers = opts.columns.map((c) => sanitizeExcelCell(c.header));
  const colWidths = headers.map((h, i) => {
    const minW = Math.max(MIN_COLUMN_WIDTH, opts.columns[i]?.minWidth ?? MIN_COLUMN_WIDTH);
    return Math.min(MAX_COLUMN_WIDTH, Math.max(minW, estimateDisplayLength(h) + 4));
  });
  const colHasArabic = headers.map((h, i) =>
    opts.columns[i]?.dir === "rtl" ? true : hasArabicText(h),
  );

  // Add header row
  const headerRow = sheet.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell, colNumber) => {
    const col = opts.columns[colNumber - 1];
    const isColRtl =
      col?.dir === "rtl" || (col?.dir !== "ltr" && (opts.rtl || colHasArabic[colNumber - 1]));
    cell.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEFF6FF" },
    };
    cell.border = HEADER_CELL_BORDER;
    cell.alignment = {
      vertical: "middle",
      horizontal: col?.align ?? (isColRtl ? "right" : "left"),
      readingOrder: isColRtl ? "rtl" : "ltr",
      wrapText: true,
    };
  });

  // Add data rows (preserving finite numbers as native numeric cells & sanitizing strings)
  opts.rows.forEach((row, rowIndex) => {
    const values = opts.columns.map((col, colIdx) => {
      const safe = sanitizeExcelValue(col.value(row, rowIndex));
      const displayLen = estimateDisplayLength(safe, col.numFmt);
      if (displayLen + 3 > colWidths[colIdx]) {
        colWidths[colIdx] = Math.min(MAX_COLUMN_WIDTH, displayLen + 3);
      }
      if (typeof safe === "string" && col.dir !== "ltr" && hasArabicText(safe)) {
        colHasArabic[colIdx] = true;
      }
      return safe;
    });

    const isBlankSeparatorRow = values.every((v) => v === "");
    const excelRow = sheet.addRow(values);

    if (isBlankSeparatorRow) {
      excelRow.height = 10;
      return;
    }

    excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const col = opts.columns[colNumber - 1];
      const isNumber = typeof cell.value === "number";
      const cellText = typeof cell.value === "string" ? cell.value : "";

      if (isNumber && col?.numFmt) {
        cell.numFmt = col.numFmt;
      }

      const isColRtl =
        col?.dir === "rtl" ||
        (col?.dir !== "ltr" && !isNumber && (hasArabicText(cellText) || colHasArabic[colNumber - 1]));

      cell.border = DATA_CELL_BORDER;
      cell.alignment = {
        vertical: "middle",
        horizontal: col?.align ?? (isNumber ? "right" : isColRtl ? "right" : "left"),
        readingOrder: isNumber ? "ltr" : isColRtl ? "rtl" : "ltr",
        wrapText: !isNumber,
      };
    });
  });

  // Explicitly apply calculated auto-width to every single column (1..columnCount)
  for (let idx = 0; idx < opts.columns.length; idx++) {
    const minW = Math.max(MIN_COLUMN_WIDTH, opts.columns[idx]?.minWidth ?? MIN_COLUMN_WIDTH);
    const column = sheet.getColumn(idx + 1);
    column.width = Math.min(MAX_COLUMN_WIDTH, Math.max(minW, colWidths[idx]));
  }
}

/**
 * Generates an `.xlsx` ArrayBuffer/Uint8Array using `exceljs` with:
 * - Bold styled header row + frozen top row
 * - Auto-width columns (explicit width on every column, minimum 12)
 * - Native numeric cells with optional `numFmt`
 * - RTL support for Arabic columns & RTL sheets
 * - Formula-injection sanitization on every string cell
 */
export async function buildExcelBuffer<T>(opts: ExcelSheetSpec<T>): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  appendStyledWorksheet(workbook, opts);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/** Generates a multi-worksheet `.xlsx` workbook reusing the exact styling & sanitization rules. */
export async function buildMultiSheetExcelBuffer(
  sheets: ExcelSheetSpec<Record<string, unknown>>[],
): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  for (const spec of sheets) {
    appendStyledWorksheet(workbook, spec);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
