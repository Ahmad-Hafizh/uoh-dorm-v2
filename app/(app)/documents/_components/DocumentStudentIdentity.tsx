"use client";

import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentStudentIdentity({
  state,
  student,
  r,
}: {
  state: DocumentsPageState;
  student: StudentProfile | null;
  r: DocumentRequest;
}) {
  const { t } = state;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
      <div className="p-3 bg-white rounded-lg border border-slate-200">
        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
          {t("full_name")}
        </span>
        <span className="text-xs font-medium text-slate-800 mt-0.5 block truncate">
          {student?.englishName || student?.arabicName || student?.full_name || r.user_name}
        </span>
      </div>

      <div className="p-3 bg-white rounded-lg border border-slate-200">
        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
          {t("passport_number")}
        </span>
        <span
          dir="ltr"
          className="text-xs font-mono font-medium text-slate-800 mt-0.5 inline-block tabular-nums"
        >
          {student?.passport_number || student?.passportNumber || "—"}
        </span>
      </div>

      <div className="p-3 bg-white rounded-lg border border-slate-200">
        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
          {t("residency_number_label")}
        </span>
        <span
          dir="ltr"
          className="text-xs font-mono font-medium text-slate-800 mt-0.5 inline-block tabular-nums"
        >
          {student?.residency_number || student?.residencyNumber || "—"}
        </span>
      </div>

      <div className="p-3 bg-white rounded-lg border border-slate-200">
        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
          {t("current_residency_expiry")}
        </span>
        <span
          dir="ltr"
          className="text-xs font-mono font-medium text-slate-800 mt-0.5 inline-block tabular-nums"
        >
          {student?.residency_expiry || student?.residencyExpiry || "—"}
        </span>
      </div>
    </div>
  );
}
