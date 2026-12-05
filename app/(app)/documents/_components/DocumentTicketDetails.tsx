"use client";

import { ArrowRight, Plane } from "lucide-react";
import { DocumentRequest } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DocumentTicketDetails({
  state,
  hasDynamicData,
  r,
}: {
  state: DocumentsPageState;
  hasDynamicData: string | false | undefined;
  r: DocumentRequest;
}) {
  const { t } = state;
  if (!hasDynamicData) return null;

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sky-900 font-semibold text-xs border-b border-sky-200 pb-2">
        <Plane className="h-4 w-4 text-sky-700" />
        <span>{t("ticket_flight_details")}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white/80 p-2.5 rounded-lg border border-sky-100">
          <span className="text-[10px] uppercase font-bold text-sky-800 block">{t("route")}</span>
          <span
            dir="ltr"
            className="text-xs font-semibold text-slate-900 mt-0.5 inline-flex items-center gap-1 tabular-nums"
          >
            <span>Hail (HAS)</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
            <span>{r.dynamic_data?.destination}</span>
          </span>
        </div>
        <div className="bg-white/80 p-2.5 rounded-lg border border-sky-100">
          <span className="text-[10px] uppercase font-bold text-sky-800 block">
            {t("trip_type")}
          </span>
          <span className="text-xs font-medium text-slate-900 mt-0.5 block">
            {r.dynamic_data?.trip_type === "round_trip" ? t("round_trip") : t("one_way")}
          </span>
        </div>
        <div className="bg-white/80 p-2.5 rounded-lg border border-sky-100">
          <span className="text-[10px] uppercase font-bold text-sky-800 block">
            {r.dynamic_data?.trip_type === "round_trip"
              ? t("departure_and_return_date")
              : t("departure_date")}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono font-medium text-slate-900 mt-0.5 inline-flex items-center gap-1 tabular-nums"
          >
            <span>{r.dynamic_data?.departure_date || "—"}</span>
            {r.dynamic_data?.trip_type === "round_trip" && r.dynamic_data?.return_date && (
              <>
                <ArrowRight className="h-3 w-3 shrink-0 text-sky-700" />
                <span className="font-semibold text-sky-800">{r.dynamic_data.return_date}</span>
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
