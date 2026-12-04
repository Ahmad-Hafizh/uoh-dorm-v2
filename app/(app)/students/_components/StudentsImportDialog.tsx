"use client";

import { useRef, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api, formatApiError } from "@/lib/api";
import {
  convertStudentsCsv,
  studentsCsvTemplate,
  type ImportIssue,
  type ImportResult,
} from "@/lib/students-import";
import { StudentsPageState } from "../_lib/useStudentsPage";

/** Must match MAX_BULK_ROWS in lib/server/create-students.ts. */
const CHUNK = 200;

type ServerSkip = {
  row: number;
  universityId: string | null;
  reasons: string[];
};

/**
 * Bulk student upload from a CSV of the registration sheet. The file is converted and cleaned
 * in the browser (lib/students-import.ts); incomplete or unprocessable rows are left out with
 * their reasons, and the remaining rows go to POST /api/students/bulk, which validates them
 * again and skips any that are already registered.
 */
export function StudentsImportDialog({ state }: { state: StudentsPageState }) {
  const { lang, load } = state;
  const ar = lang === "ar";
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ImportResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<{
    created: number;
    skipped: ImportIssue[];
  } | null>(null);

  const reset = () => {
    setFileName("");
    setParsed(null);
    setFileError(null);
    setDone(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    reset();
    if (!file) return;
    setFileName(file.name);
    if (!/\.csv$/i.test(file.name)) {
      setFileError(
        ar
          ? "يرجى اختيار ملف CSV (احفظ ملف Excel بصيغة CSV UTF-8)."
          : "Choose a .csv file (in Excel: Save As → CSV UTF-8).",
      );
      return;
    }
    try {
      setParsed(convertStudentsCsv(await file.text()));
    } catch (e) {
      setFileError(e instanceof Error ? e.message : String(e));
    }
  };

  const runImport = async () => {
    if (!parsed?.rows.length) return;
    setImporting(true);
    let created = 0;
    const skipped: ImportIssue[] = [];
    try {
      for (let start = 0; start < parsed.rows.length; start += CHUNK) {
        const rows = parsed.rows.slice(start, start + CHUNK);
        const { data } = await api.post<{
          created: number;
          skipped: ServerSkip[];
        }>("/students/bulk", { rows }, { timeout: 180_000 });
        created += data.created;
        for (const s of data.skipped) {
          skipped.push({
            line: parsed.lines[start + s.row - 1],
            universityId: s.universityId,
            reasons: s.reasons,
          });
        }
      }
      setDone({ created, skipped });
      if (created) {
        toast.success(
          ar ? `تمت إضافة ${created} طالب` : `${created} students imported`,
          {
            description: ar
              ? "كلمة المرور الأولية هي الرقم الجامعي (بدون حرف S) ويجب تغييرها عند أول تسجيل دخول."
              : "Initial password is each student's University ID (digits without 'S') and must be changed on first sign-in.",
          },
        );
        load();
      }
    } catch (e) {
      // Earlier chunks may already be saved; show what we know and reload the list.
      if (created) {
        setDone({ created, skipped });
        load();
      }
      toast.error(
        formatApiError(
          axios.isAxiosError(e) ? e.response?.data?.detail : undefined,
        ),
      );
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(
      new Blob([studentsCsvTemplate()], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Button
        variant="outline"
        className="h-9 rounded-lg bg-white border-slate-200 text-xs font-medium gap-1.5"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        data-testid="import-students-btn"
      >
        <FileUp className="h-3.5 w-3.5" />
        {ar ? "استيراد CSV" : "Import CSV"}
      </Button>

      <Dialog open={open} onOpenChange={(o) => !importing && setOpen(o)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {ar ? "استيراد الطلاب من CSV" : "Import students from CSV"}
            </DialogTitle>
            <DialogDescription>
              {ar
                ? "الأعمدة المطلوبة: الاسم بالعربي، الاسم بالإنجليزية، رقم الجواز، الجنسية، رقم الجوال، الرقم الجامعي، رقم الإقامة. اختياري: تاريخ الوصول، رقم الغرفة. كلمة المرور الأولية هي الرقم الجامعي (الأرقام بدون حرف S) ويجب تغييرها عند أول دخول."
                : "Required columns: Arabic name, English name, passport number, nationality, phone, university ID, residency number. Optional: arrival date, room number. The initial password is the University ID (digits without 'S') and must be changed at first sign-in."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
              data-testid="import-students-file"
            />
            <Button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={importing}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              {ar ? "اختيار ملف" : "Choose file"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={downloadTemplate}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              {ar ? "تنزيل القالب" : "Download template"}
            </Button>
            {fileName && (
              <span className="text-xs text-muted-foreground truncate">
                {fileName}
              </span>
            )}
          </div>

          {fileError && (
            <p className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
              {fileError}
            </p>
          )}

          {parsed && !done && (
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {ar
                  ? `${parsed.rows.length} صف جاهز للاستيراد`
                  : `${parsed.rows.length} row(s) ready to import`}
              </p>
              {parsed.ignoredColumns.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {ar ? "أعمدة متجاهلة: " : "Ignored columns: "}
                  {parsed.ignoredColumns.join(", ")}
                </p>
              )}
              <IssueList
                title={
                  ar
                    ? `${parsed.skipped.length} صف سيتم تخطيه`
                    : `${parsed.skipped.length} row(s) will be skipped`
                }
                issues={parsed.skipped}
                tone="error"
                lineLabel={ar ? "سطر" : "Line"}
              />
              <IssueList
                title={
                  ar
                    ? `${parsed.warnings.length} تنبيه`
                    : `${parsed.warnings.length} warning(s)`
                }
                issues={parsed.warnings}
                tone="warning"
                lineLabel={ar ? "سطر" : "Line"}
              />
            </div>
          )}

          {done && (
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {ar
                  ? `تمت إضافة ${done.created} طالب`
                  : `${done.created} student(s) created`}
              </p>
              {done.created > 0 && (
                <p className="rounded-md border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
                  {ar
                    ? "كلمة المرور الأولية لكل طالب هي رقمه الجامعي (الأرقام بدون حرف S)، وسيُطلب منه تغييرها فور أول تسجيل دخول."
                    : "Each student's initial password is their University ID (digits without 'S'), and they will be required to change it on first sign-in."}
                </p>
              )}
              <IssueList
                title={
                  ar
                    ? `${done.skipped.length} صف رفضه الخادم`
                    : `${done.skipped.length} row(s) rejected by the server`
                }
                issues={done.skipped}
                tone="error"
                lineLabel={ar ? "سطر" : "Line"}
              />
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={importing}
            >
              {done ? (ar ? "إغلاق" : "Close") : ar ? "إلغاء" : "Cancel"}
            </Button>
            {!done && (
              <Button
                onClick={runImport}
                disabled={importing || !parsed?.rows.length}
                data-testid="import-students-submit"
              >
                {importing
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : ar
                    ? `استيراد ${parsed?.rows.length ?? 0} طالب`
                    : `Import ${parsed?.rows.length ?? 0} student(s)`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function IssueList({
  title,
  issues,
  tone,
  lineLabel,
}: {
  title: string;
  issues: ImportIssue[];
  tone: "error" | "warning";
  lineLabel: string;
}) {
  if (!issues.length) return null;
  const Icon = tone === "error" ? XCircle : AlertTriangle;
  const color = tone === "error" ? "text-destructive" : "text-amber-600";
  return (
    <div className="space-y-1.5">
      <p className={`flex items-center gap-2 font-medium ${color}`}>
        <Icon className="h-4 w-4" />
        {title}
      </p>
      <ul className="max-h-48 overflow-y-auto rounded-md border divide-y text-xs">
        {issues.map((issue) => (
          <li key={`${issue.line}-${issue.reasons[0]}`} className="px-3 py-2">
            <span className="font-medium">
              {lineLabel} {issue.line}
              {issue.universityId ? ` · ${issue.universityId}` : ""}
            </span>
            <span className="text-muted-foreground">
              {" "}
              — {issue.reasons.join("; ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
