"use client";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Printer, User } from "lucide-react";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentStudentHeader({
  state,
  student,
  r,
}: {
  state: DocumentsPageState;
  student: StudentProfile | null;
  r: DocumentRequest;
}) {
  const { t, handlePrintDossier } = state;
  const isStudentVisa = (student?.residency_type || student?.residencyType) === "STUDENT_VISA";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-control">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <User className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900 truncate">
            {student?.arabicName || student?.englishName || student?.full_name || r.user_name}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {t("student_dossier")} · {t("doc_id_prefix")}{" "}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {r.id.slice(0, 8).toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={isStudentVisa ? "student_visa" : "iqomah"} />
        <Button
          size="sm"
          variant="pillSecondary"
          className="gap-1.5"
          onClick={() => handlePrintDossier(r)}
        >
          <Printer className="h-3.5 w-3.5" />
          <span>{t("print_report")}</span>
        </Button>
      </div>
    </div>
  );
}
