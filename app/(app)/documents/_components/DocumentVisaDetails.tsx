"use client";

import { Plane } from "lucide-react";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentVisaDetails({
  state,
  r,
  student,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
  student: StudentProfile | null;
}) {
  const { t } = state;
  return (
    <>
      {r.request_type === "exit_reentry_visa" && r.dynamic_data?.visa_validity_type && (
        <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-purple-900 font-semibold text-xs border-b border-purple-200 pb-2">
            <Plane className="h-4 w-4 text-purple-700" />
            <span>
              {t("exit_reentry_visa")} · {t("visa_validity")}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white/80 p-2.5 rounded border border-purple-100">
              <span className="text-[10px] uppercase font-bold text-purple-800 block">
                {t("visa_validity")}
              </span>
              <span className="text-xs font-semibold text-slate-900 mt-0.5 block">
                {r.dynamic_data.visa_validity_type === "return_before"
                  ? t("return_to_ksa_before")
                  : t("duration_in_days")}
              </span>
            </div>
            <div className="bg-white/80 p-2.5 rounded border border-purple-100">
              <span className="text-[10px] uppercase font-bold text-purple-800 block">
                {r.dynamic_data.visa_validity_type === "return_before"
                  ? t("return_to_ksa_before")
                  : t("duration_in_days")}
              </span>
              <span className="text-xs font-mono font-bold text-slate-900 mt-0.5 block">
                {r.dynamic_data.visa_validity_type === "return_before"
                  ? r.dynamic_data.return_to_ksa_before || "—"
                  : `${r.dynamic_data.duration_days || "—"} ${t("days")}`}
              </span>
            </div>
            <div className="bg-white/80 p-2.5 rounded border border-purple-100">
              <span className="text-[10px] uppercase font-bold text-purple-800 block">
                {t("current_residency_expiry")}
              </span>
              <span className="text-xs font-mono text-slate-900 mt-0.5 block">
                {r.dynamic_data.resident_id_expiry ||
                  student?.residency_expiry ||
                  student?.residencyExpiry ||
                  "—"}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
