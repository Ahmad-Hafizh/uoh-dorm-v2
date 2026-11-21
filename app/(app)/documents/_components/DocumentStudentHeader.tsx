"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary">
          <User className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-bold text-slate-900">
            {student?.arabicName || student?.englishName || student?.full_name || r.user_name}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {t("student_dossier")} · ID: {r.id.slice(0, 8).toUpperCase()}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge
          variant="secondary"
          className={
            (student?.residency_type || student?.residencyType) === "STUDENT_VISA"
              ? "bg-purple-100 text-purple-800"
              : "bg-emerald-100 text-emerald-800"
          }
        >
          {(student?.residency_type || student?.residencyType) === "STUDENT_VISA"
            ? "Student Visa (فيزا طالب)"
            : "Iqomah (إقامة)"}
        </Badge>
        <Button
          size="sm"
          variant="secondary"
          className="gap-1.5 h-8 text-xs"
          onClick={() => handlePrintDossier(r)}
        >
          <Printer className="h-3.5 w-3.5" />
          {t("print_report")}
        </Button>
      </div>
    </div>
  );
}
