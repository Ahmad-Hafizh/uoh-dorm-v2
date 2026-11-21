"use client";

import { Badge } from "@/components/ui/badge";
import { FileText, Plane, Calendar, CreditCard } from "lucide-react";
import { DocumentRequest } from "../_lib/types";
import { statusBadge } from "./statusBadge";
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
          className="bg-primary/10 text-primary hover:bg-primary/15 text-[10px]"
        >
          {t(r.request_type)}
        </Badge>
        {statusBadge(r.status, t)}
        {isStaff && <span className="text-xs font-medium text-slate-700">· {r.user_name}</span>}
        {hasDynamicData && (
          <Badge
            variant="outline"
            className="bg-sky-50 text-sky-800 border-sky-200 text-[10px] gap-1"
          >
            <Plane className="h-3 w-3" />
            <span>
              HAS ➔ {r.dynamic_data?.destination?.split(" - ")[0] || r.dynamic_data?.destination}
            </span>
          </Badge>
        )}
        {r.request_type === "update_passport" && (
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] gap-1"
          >
            <CreditCard className="h-3 w-3" />
            <span>{r.dynamic_data?.new_passport_number || "Passport Update"}</span>
          </Badge>
        )}
        {r.request_type === "exit_reentry_visa" && r.dynamic_data?.visa_validity_type && (
          <Badge
            variant="outline"
            className="bg-purple-50 text-purple-800 border-purple-200 text-[10px] gap-1"
          >
            <Calendar className="h-3 w-3" />
            <span>
              {r.dynamic_data.visa_validity_type === "return_before"
                ? `${t("return_to_ksa_before")}: ${r.dynamic_data.return_to_ksa_before || "—"}`
                : `${t("duration_in_days")}: ${r.dynamic_data.duration_days || "—"} ${t("days")}`}
            </span>
          </Badge>
        )}
        {r.request_type === "letter_of_enrollment" && r.dynamic_data?.addressed_to && (
          <Badge
            variant="outline"
            className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] gap-1"
          >
            <FileText className="h-3 w-3" />
            <span>
              {t("addressed_to")}:{" "}
              {r.dynamic_data.addressed_to === "Other"
                ? r.dynamic_data.addressed_to_other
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
        <div className="mt-3 rounded-md bg-slate-50 border border-slate-200 p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
            {t("admin_note")}
          </div>
          <div className="text-sm text-slate-700">{r.admin_note}</div>
        </div>
      )}

      <div className="text-[11px] text-muted-foreground mt-2 tabular-nums">
        {new Date(r.created_at).toLocaleString()}
      </div>
    </div>
  );
}
