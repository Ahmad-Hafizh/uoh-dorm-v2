import { getCountryLabel } from "@/constants/countries";
import { buildExcelBuffer } from "@/lib/excel";
import type { Student } from "../../_lib/types";
import { resolveStudentResidencyType } from "../../_lib/expiry";
import type { PrintColumnDef } from "./StudentPrintDocument";

export type PrintColumnKey =
  | "row_number"
  | "arabic_name"
  | "english_name"
  | "university_id"
  | "nationality"
  | "room_number"
  | "phone"
  | "program"
  | "academic_year"
  | "passport"
  | "residency";

export type PrintPresetId = "handover" | "roster" | "immigration" | "custom";
export type PrintDataScope = "selected" | "filtered" | "all";
export type PrintSortBy = "room" | "name" | "universityId";

export const HANDOVER_COLUMNS: Record<PrintColumnKey, boolean> = {
  row_number: true,
  arabic_name: true,
  english_name: true,
  university_id: true,
  nationality: false,
  room_number: true,
  phone: false,
  program: false,
  academic_year: false,
  passport: false,
  residency: false,
};

export const ROSTER_COLUMNS: Record<PrintColumnKey, boolean> = {
  row_number: true,
  arabic_name: true,
  english_name: true,
  university_id: true,
  nationality: true,
  room_number: true,
  phone: true,
  program: true,
  academic_year: true,
  passport: true,
  residency: true,
};

export const IMMIGRATION_COLUMNS: Record<PrintColumnKey, boolean> = {
  row_number: true,
  arabic_name: true,
  english_name: true,
  university_id: false,
  nationality: true,
  room_number: false,
  phone: false,
  program: false,
  academic_year: false,
  passport: true,
  residency: true,
};

function getResidencyNumber(s: Student): string {
  return s.residency_number || s.iqomah_number || "";
}

function getResidencyExpiry(s: Student): string {
  const raw = s.residency_expiry || s.iqomah_expiry || "";
  return raw ? String(raw).split("T")[0] : "";
}

function getPassportExpiry(s: Student): string {
  return s.passport_expiry ? String(s.passport_expiry).split("T")[0] : "";
}

export function buildStudentPrintColumns(opts: {
  selectedColumns: Record<PrintColumnKey, boolean>;
  includeNotes: boolean;
  includeSignature: boolean;
  customBlankTitle: string;
  lang: "ar" | "en";
  t: (key: string) => string;
  getProgramDisplay: (val?: string) => string;
}): PrintColumnDef[] {
  const {
    selectedColumns,
    includeNotes,
    includeSignature,
    customBlankTitle,
    lang,
    t,
    getProgramDisplay,
  } = opts;
  const cols: PrintColumnDef[] = [];

  if (selectedColumns.row_number) {
    cols.push({
      id: "row_number",
      header: "#",
      getValue: (_s, idx) => String(idx + 1),
      align: "center",
      mono: true,
      minWidthClass: "w-9",
    });
  }

  if (selectedColumns.arabic_name) {
    cols.push({
      id: "arabic_name",
      header: t("col_arabic_name"),
      getValue: (s) => s.arabicName || s.full_name || "—",
      dir: "rtl",
      minWidthClass: "min-w-[130px]",
    });
  }

  if (selectedColumns.english_name) {
    cols.push({
      id: "english_name",
      header: t("col_english_name"),
      getValue: (s) => s.englishName || s.full_name || "—",
      dir: "ltr",
      minWidthClass: "min-w-[130px]",
    });
  }

  if (selectedColumns.university_id) {
    cols.push({
      id: "university_id",
      header: t("university_id"),
      getValue: (s) => (s.universityId ? String(s.universityId) : "—"),
      align: "center",
      dir: "ltr",
      mono: true,
    });
  }

  if (selectedColumns.nationality) {
    cols.push({
      id: "nationality",
      header: t("nationality"),
      getValue: (s) => getCountryLabel(s.nationality, lang) || s.nationality || "—",
    });
  }

  if (selectedColumns.room_number) {
    cols.push({
      id: "room_number",
      header: t("room_number"),
      getValue: (s) => {
        if ((s.residenceStatus || "INSIDE_SAKAN") === "OUTSIDE_SAKAN") {
          return s.address ? `${t("outside_sakan")} (${s.address})` : t("outside_sakan");
        }
        return s.room_number || "—";
      },
      align: "center",
      mono: true,
    });
  }

  if (selectedColumns.phone) {
    cols.push({
      id: "phone",
      header: t("phone"),
      getValue: (s) => s.phone || "—",
      align: "center",
      dir: "ltr",
      mono: true,
    });
  }

  if (selectedColumns.program) {
    cols.push({
      id: "program",
      header: t("program_study"),
      getValue: (s) => getProgramDisplay(s.programStudy || s.program),
    });
  }

  if (selectedColumns.academic_year) {
    cols.push({
      id: "academic_year",
      header: t("academic_year"),
      getValue: (s) => s.academicYear || s.academic_year || "—",
      align: "center",
      dir: "ltr",
      mono: true,
    });
  }

  if (selectedColumns.passport) {
    cols.push({
      id: "passport_number",
      header: t("col_passport_no"),
      getValue: (s) => s.passport_number || "—",
      align: "center",
      dir: "ltr",
      mono: true,
    });
    cols.push({
      id: "passport_expiry",
      header: t("col_passport_expiry"),
      getValue: (s) => getPassportExpiry(s) || "—",
      align: "center",
      dir: "ltr",
      mono: true,
    });
  }

  if (selectedColumns.residency) {
    cols.push({
      id: "residency_number",
      header: t("col_residency_no_type"),
      getValue: (s) => {
        const num = getResidencyNumber(s);
        const typeLabel =
          resolveStudentResidencyType(s) === "STUDENT_VISA"
            ? t("residency_student_visa")
            : t("residency_iqomah");
        return num ? `${num} (${typeLabel})` : "—";
      },
      dir: "ltr",
      mono: true,
    });
    cols.push({
      id: "residency_expiry",
      header: t("col_residency_expiry"),
      getValue: (s) => getResidencyExpiry(s) || "—",
      align: "center",
      dir: "ltr",
      mono: true,
    });
  }

  if (includeNotes) {
    cols.push({
      id: "notes",
      header: t("notes_header"),
      getValue: () => "",
      minWidthClass: "min-w-[110px]",
      isBlank: true,
    });
  }

  if (customBlankTitle.trim()) {
    cols.push({
      id: "custom_blank",
      header: customBlankTitle.trim(),
      getValue: () => "",
      minWidthClass: "min-w-[100px]",
      isBlank: true,
    });
  }

  if (includeSignature) {
    cols.push({
      id: "signature",
      header: t("signature_header"),
      getValue: () => "",
      align: "center",
      minWidthClass: "min-w-[130px]",
      isBlank: true,
    });
  }

  return cols;
}

/** Downloads a UTF-8 BOM CSV with spreadsheet formula-injection neutralization. */
export function downloadStudentTableCsv(
  students: Student[],
  columns: PrintColumnDef[],
  title: string,
) {
  const escapeCell = (v: unknown) => {
    const str = String(v ?? "");
    const safe = /^(?:[\s\x00-\x1f]*[=+\-@]|[\t\r\n])/.test(str) ? `'${str}` : str;
    return `"${safe.replaceAll('"', '""')}"`;
  };

  const lines = [
    columns.map((c) => escapeCell(c.header)).join(","),
    ...students.map((s, idx) =>
      columns
        .map((c) => escapeCell(c.isBlank ? "" : c.getValue(s, idx)))
        .join(","),
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const safeSlug =
    title
      .trim()
      .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "students-list";
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Downloads a formatted `.xlsx` workbook with bold headers, auto-width, RTL support, and formula neutralization. */
export async function downloadStudentTableXlsx(
  students: Student[],
  columns: PrintColumnDef[],
  title: string,
  lang: "ar" | "en",
  defaultSheetName = "Students",
) {
  const bytes = await buildExcelBuffer<Student>({
    sheetName: title || defaultSheetName,
    rtl: lang === "ar",
    rows: students,
    columns: columns.map((c) => ({
      header: c.header,
      value: (s, idx) => (c.isBlank ? "" : c.getValue(s, idx)),
      dir: c.dir,
      align:
        c.align === "center"
          ? "center"
          : c.align === "start"
            ? lang === "en"
              ? "left"
              : "right"
            : c.align === "end"
              ? lang === "en"
                ? "right"
                : "left"
              : undefined,
    })),
  });

  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const safeSlug =
    title
      .trim()
      .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "students-list";
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeSlug}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
