"use client";

import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { Paperclip } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { toCatalogServiceCode } from "@/lib/documents/service-registry";

export interface RequestAttachmentsFieldsProps {
  requestType: string;
  attachments: string[];
  onAttachmentsChange: (next: string[]) => void;
  kindPrefix: string;
}

const DEDICATED_ATTACHMENT_SERVICES = new Set([
  "RETURN_TICKET",
  "ONE_WAY_TICKET",
  "TICKET_REIMBURSEMENT",
  "ARRIVAL_ALLOWANCE",
  "GRADUATION_ALLOWANCE",
  "STIPEND_DISBURSEMENT",
  "STUDENT_AID",
  "RESIDENCY",
  "FINAL_EXIT_VISA",
  "VISITOR_ID_RENEWAL",
  "CAR_PURCHASE_LETTER",
  "PASSPORT",
  "LETTER_OF_ENROLLMENT",
]);

export function RequestAttachmentsFields({
  requestType,
  attachments,
  onAttachmentsChange,
  kindPrefix,
}: RequestAttachmentsFieldsProps) {
  const { t } = useI18n();
  const canonical = toCatalogServiceCode(requestType);
  if (!canonical || DEDICATED_ATTACHMENT_SERVICES.has(canonical)) {
    return null;
  }

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1.5">
        <Paperclip className="h-3.5 w-3.5" />
        <span>{t("attachments")}</span>
      </Label>
      <div className="space-y-2">
        {attachments.map((fid, idx) => (
          <FileUpload
            key={`${fid}-${idx}`}
            label=""
            kind={`${kindPrefix}-${idx}`}
            value={fid}
            onChange={(newId: string | null) => {
              const arr = [...attachments];
              if (newId) arr[idx] = newId;
              else arr.splice(idx, 1);
              onAttachmentsChange(arr);
            }}
          />
        ))}
        <FileUpload
          key={`${kindPrefix}-new-${attachments.length}`}
          kind={`${kindPrefix}-new-${attachments.length}`}
          value={null}
          onChange={(id: string | null) => id && onAttachmentsChange([...attachments, id])}
          label={t("add_attachment")}
        />
      </div>
      <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
    </div>
  );
}
