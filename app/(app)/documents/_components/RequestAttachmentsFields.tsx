"use client";

import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { Paperclip } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

export interface RequestAttachmentsFieldsProps {
  requestType: string;
  attachments: string[];
  onAttachmentsChange: (next: string[]) => void;
  kindPrefix: string;
}

export function RequestAttachmentsFields({
  requestType,
  attachments,
  onAttachmentsChange,
  kindPrefix,
}: RequestAttachmentsFieldsProps) {
  const { t } = useI18n();
  if (
    requestType === "return_ticket" ||
    requestType === "update_passport" ||
    requestType === "iqomah_renewal" ||
    requestType === "letter_of_enrollment"
  ) {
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
    </div>
  );
}
