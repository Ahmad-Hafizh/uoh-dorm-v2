"use client";

import { CreditCard } from "lucide-react";
import { DocumentRequest } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentPassportUpdateDetails({
  state,
  r,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
}) {
  const { t } = state;
  if (r.request_type !== "update_passport" || !r.dynamic_data) return null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
      <div className="flex items-center gap-2 text-amber-900 font-semibold text-xs border-b border-amber-200 pb-2">
        <CreditCard className="h-4 w-4 text-amber-700" />
        <span>
          {t("update_passport")} ({t("doc_passport_new_submitted")})
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white/90 p-2.5 rounded-lg border border-amber-100">
          <span className="text-[10px] uppercase font-bold text-amber-800 block">
            {t("new_passport_number")}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono font-bold text-slate-900 mt-0.5 inline-block tabular-nums"
          >
            {r.dynamic_data.new_passport_number || "—"}
          </span>
        </div>
        <div className="bg-white/90 p-2.5 rounded-lg border border-amber-100">
          <span className="text-[10px] uppercase font-bold text-amber-800 block">
            {t("date_of_issue")}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono text-slate-900 mt-0.5 inline-block tabular-nums"
          >
            {r.dynamic_data.date_of_issue || "—"}
          </span>
        </div>
        <div className="bg-white/90 p-2.5 rounded-lg border border-amber-100">
          <span className="text-[10px] uppercase font-bold text-amber-800 block">
            {t("date_of_expiry")}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono text-slate-900 mt-0.5 inline-block tabular-nums"
          >
            {r.dynamic_data.date_of_expiry || "—"}
          </span>
        </div>
        <div className="bg-white/90 p-2.5 rounded-lg border border-amber-100">
          <span className="text-[10px] uppercase font-bold text-amber-800 block">
            {t("issuing_office")}
          </span>
          <span className="text-xs font-medium text-slate-900 mt-0.5 block">
            {r.dynamic_data.issuing_office || "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
