"use client";

import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ArrowRight, FileText, Plane, Calendar, CreditCard } from "lucide-react";
import { DocumentRequest } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { AttachmentPill } from "./AttachmentPill";

export function DocumentRequestSummary({
  state,
  r,
  hasDynamicData,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
  hasDynamicData: string | false | undefined;
}) {
  const { t, isStaff } = state;
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant="secondary"
          className="rounded-full bg-primary/10 text-primary hover:bg-primary/15 text-[11px] font-semibold"
        >
          {t(r.request_type)}
        </Badge>
        <StatusBadge status={r.status} />
        {isStaff && <span className="text-xs font-medium text-slate-700">· {r.user_name}</span>}
        {hasDynamicData && (
          <Badge
            variant="outline"
            className="rounded-full bg-sky-50 text-sky-800 border-sky-200 text-[11px] gap-1"
          >
            <Plane className="h-3 w-3 shrink-0" />
            <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
              <span>HAS</span>
              <ArrowRight className="h-3 w-3 shrink-0" />
              <span>{r.dynamic_data?.destination?.split(" - ")[0] || r.dynamic_data?.destination}</span>
            </span>
          </Badge>
        )}
        {r.request_type === "update_passport" && (
          <Badge
            variant="outline"
            className="rounded-full bg-amber-50 text-amber-800 border-amber-200 text-[11px] gap-1"
          >
            <CreditCard className="h-3 w-3 shrink-0" />
            <span
              dir={r.dynamic_data?.new_passport_number ? "ltr" : undefined}
              className="tabular-nums"
            >
              {r.dynamic_data?.new_passport_number || t("doc_passport_update_badge")}
            </span>
          </Badge>
        )}
        {r.request_type === "exit_reentry_visa" && r.dynamic_data?.visa_validity_type && (
          <Badge
            variant="outline"
            className="rounded-full bg-purple-50 text-purple-800 border-purple-200 text-[11px] gap-1"
          >
            <Calendar className="h-3 w-3 shrink-0" />
            <span>
              {r.dynamic_data.visa_validity_type === "return_before" ? (
                <>
                  {t("return_to_ksa_before")}:{" "}
                  <span dir="ltr" className="inline-block tabular-nums">
                    {r.dynamic_data.return_to_ksa_before || "—"}
                  </span>
                </>
              ) : (
                <>
                  {t("duration_in_days")}:{" "}
                  <span className="tabular-nums">
                    {r.dynamic_data.duration_days || "—"} {t("days")}
                  </span>
                </>
              )}
            </span>
          </Badge>
        )}
        {r.request_type === "letter_of_enrollment" && r.dynamic_data?.addressed_to && (
          <Badge
            variant="outline"
            className="rounded-full bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px] gap-1"
          >
            <FileText className="h-3 w-3 shrink-0" />
            <span>
              {t("addressed_to")}:{" "}
              {r.dynamic_data.addressed_to === "Other"
                ? r.dynamic_data.addressed_to_other || t("other")
                : r.dynamic_data.addressed_to}
              {r.dynamic_data.letter_language &&
                ` (${r.dynamic_data.letter_language.toUpperCase()})`}
            </span>
          </Badge>
        )}
      </div>

      {r.notes && <p className="text-sm text-slate-600 mt-2 leading-relaxed">{r.notes}</p>}

      {/* Standard Attachment Pills (if any) */}
      {r.attachment_file_ids && r.attachment_file_ids.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.attachment_file_ids.map((fid) => (
            <AttachmentPill key={fid} fileId={fid} />
          ))}
        </div>
      )}

      {r.admin_note && (
        <div className="mt-3 rounded-2xl bg-slate-50 border border-slate-200 p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
            {t("admin_note")}
          </div>
          <div className="text-sm text-slate-700">{r.admin_note}</div>
        </div>
      )}

      <div className="text-[11px] text-muted-foreground mt-2">
        <span dir="ltr" className="inline-block tabular-nums">
          {new Date(r.created_at).toLocaleString()}
        </span>
      </div>
    </div>
  );
}
