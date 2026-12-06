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
  const { t, load } = state;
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
      setFileError(t("students_import_invalid_file"));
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
        toast.success(t("students_import_success_toast").replace("{count}", String(created)), {
          description: t("students_import_success_desc"),
        });
        load();
      }
    } catch (e) {
      // Earlier chunks may already be saved; show what we know and reload the list.
      if (created) {
        setDone({ created, skipped });
        load();
      }
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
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
        variant="pillSecondary"
        className="gap-1.5"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        data-testid="import-students-btn"
      >
        <FileUp className="h-3.5 w-3.5 text-slate-500" />
        <span>{t("students_import_csv")}</span>
      </Button>

      <Dialog open={open} onOpenChange={(o) => !importing && setOpen(o)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("students_import_title")}</DialogTitle>
            <DialogDescription>{t("students_import_desc")}</DialogDescription>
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
              variant="pillPrimary"
              onClick={() => fileInput.current?.click()}
              disabled={importing}
              className="gap-2"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t("choose_file")}</span>
            </Button>
            <Button
              type="button"
              variant="pillSecondary"
              onClick={downloadTemplate}
              className="gap-2"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t("students_import_download_template")}</span>
            </Button>
            {fileName && (
              <span className="text-xs text-slate-500 truncate max-w-full" dir="ltr">
                {fileName}
              </span>
            )}
          </div>

          {fileError && (
            <p className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{fileError}</span>
            </p>
          )}

          {parsed && !done && (
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-slate-900 tabular-nums">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {t("students_import_rows_ready").replace("{count}", String(parsed.rows.length))}
                </span>
              </p>
              {parsed.ignoredColumns.length > 0 && (
                <p className="text-xs text-slate-500">
                  {t("students_import_ignored_columns")} {parsed.ignoredColumns.join(", ")}
                </p>
              )}
              <IssueList
                title={t("students_import_rows_skipped").replace(
                  "{count}",
                  String(parsed.skipped.length),
                )}
                issues={parsed.skipped}
                tone="error"
                lineLabel={t("students_import_line_label")}
              />
              <IssueList
                title={t("students_import_warnings").replace(
                  "{count}",
                  String(parsed.warnings.length),
                )}
                issues={parsed.warnings}
                tone="warning"
                lineLabel={t("students_import_line_label")}
              />
            </div>
          )}

          {done && (
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-slate-900 tabular-nums">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {t("students_import_created_count").replace("{count}", String(done.created))}
                </span>
              </p>
              {done.created > 0 && (
                <p className="rounded-2xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs text-sky-900">
                  {t("students_import_initial_password_note")}
                </p>
              )}
              <IssueList
                title={t("students_import_server_rejected").replace(
                  "{count}",
                  String(done.skipped.length),
                )}
                issues={done.skipped}
                tone="error"
                lineLabel={t("students_import_line_label")}
              />
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => setOpen(false)}
              disabled={importing}
              className="w-full sm:w-auto"
            >
              {done ? t("close") : t("cancel")}
            </Button>
            {!done && (
              <Button
                type="button"
                variant="pillPrimary"
                onClick={runImport}
                disabled={importing || !parsed?.rows.length}
                className="w-full sm:w-auto gap-1.5 tabular-nums"
                data-testid="import-students-submit"
              >
                {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {t("students_import_submit").replace(
                    "{count}",
                    String(parsed?.rows.length ?? 0),
                  )}
                </span>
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
  const color = tone === "error" ? "text-rose-600" : "text-amber-600";
  return (
    <div className="space-y-1.5">
      <p className={`flex items-center gap-2 font-medium tabular-nums ${color}`}>
        <Icon className="h-4 w-4 shrink-0" />
        <span>{title}</span>
      </p>
      <ul className="max-h-48 overflow-y-auto rounded-2xl border border-border-subtle divide-y divide-slate-100 text-xs">
        {issues.map((issue) => (
          <li key={`${issue.line}-${issue.reasons[0]}`} className="px-3.5 py-2">
            <span className="font-medium tabular-nums">
              {lineLabel} {issue.line}
              {issue.universityId ? (
                <>
                  {" · "}
                  <span dir="ltr" className="inline-block font-mono">
                    {issue.universityId}
                  </span>
                </>
              ) : null}
            </span>
            <span className="text-slate-500"> — {issue.reasons.join("; ")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
