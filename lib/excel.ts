export interface ExcelColumnSpec<T> {
  header: string;
  value: (row: T, index: number) => unknown;
  dir?: "rtl" | "ltr";
  align?: "left" | "center" | "right";
  minWidth?: number;
}

const FORMULA_PREFIX = /^[=+@\-\t\r]/;
const ARABIC_RE = /[\u0600-\u06FF]/;

/** Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on exported cell values. */
export function sanitizeExcelCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

export function hasArabicText(value: string): boolean {
  return ARABIC_RE.test(value);
}

/**
 * Generates an `.xlsx` ArrayBuffer/Uint8Array using `exceljs` with:
 * - Bold styled header row + frozen top row
 * - Auto-width columns
 * - RTL support for Arabic columns & RTL sheets
 * - Formula-injection sanitization on every cell
 */
export async function buildExcelBuffer<T>(opts: {
  sheetName: string;
  columns: ExcelColumnSpec<T>[];
  rows: T[];
  rtl?: boolean;
}): Promise<Uint8Array> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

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
  const colWidths = headers.map((h, i) =>
    Math.max(opts.columns[i]?.minWidth ?? 12, h.length + 4),
  );
  const colHasArabic = headers.map((h, i) =>
    opts.columns[i]?.dir === "rtl" ? true : hasArabicText(h),
  );

  // Add header row
  const headerRow = sheet.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell, colNumber) => {
    const col = opts.columns[colNumber - 1];
    const isColRtl = col?.dir === "rtl" || (col?.dir !== "ltr" && (opts.rtl || colHasArabic[colNumber - 1]));
    cell.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEFF6FF" },
    };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col?.align ?? (isColRtl ? "right" : "left"),
      readingOrder: isColRtl ? "rtl" : "ltr",
      wrapText: true,
    };
  });

  // Add data rows
  opts.rows.forEach((row, rowIndex) => {
    const values = opts.columns.map((col, colIdx) => {
      const safe = sanitizeExcelCell(col.value(row, rowIndex));
      const longestLine = safe.split(/\r?\n/).reduce((m, s) => Math.max(m, s.length), 0);
      if (longestLine + 3 > colWidths[colIdx]) {
        colWidths[colIdx] = Math.min(50, longestLine + 3);
      }
      if (col.dir !== "ltr" && hasArabicText(safe)) {
        colHasArabic[colIdx] = true;
      }
      return safe;
    });

    const excelRow = sheet.addRow(values);
    excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const col = opts.columns[colNumber - 1];
      const cellText = typeof cell.value === "string" ? cell.value : "";
      const isColRtl =
        col?.dir === "rtl" ||
        (col?.dir !== "ltr" && (hasArabicText(cellText) || colHasArabic[colNumber - 1]));
      cell.alignment = {
        vertical: "middle",
        horizontal: col?.align ?? (isColRtl ? "right" : "left"),
        readingOrder: isColRtl ? "rtl" : "ltr",
        wrapText: true,
      };
    });
  });

  // Apply calculated auto-widths
  opts.columns.forEach((_col, idx) => {
    sheet.getColumn(idx + 1).width = Math.min(50, Math.max(10, colWidths[idx]));
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
