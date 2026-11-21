"use client";

import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { Paperclip } from "lucide-react";
import { DocumentRequestItem } from "../_lib/newDocumentRequest";
import { EditDocumentRequestState } from "../_lib/useEditDocumentRequest";

export function EditRequestAttachments({
  state,
  watchedAttachments,
  doc,
}: {
  state: EditDocumentRequestState;
  watchedAttachments: string[];
  doc: DocumentRequestItem;
}) {
  const { t, setValue } = state;
  return (
    <>
      {doc.request_type !== "return_ticket" &&
        doc.request_type !== "update_passport" &&
        doc.request_type !== "iqomah_renewal" &&
        doc.request_type !== "letter_of_enrollment" && (
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              {t("attachments")}
            </Label>
            <div className="space-y-2">
              {watchedAttachments.map((fid, idx) => (
                <FileUpload
                  key={fid + idx}
                  label=""
                  kind={`edit-att-${idx}`}
                  value={fid}
                  onChange={(newId: string | null) => {
                    const arr = [...watchedAttachments];
                    if (newId) arr[idx] = newId;
                    else arr.splice(idx, 1);
                    setValue("attachment_file_ids", arr);
                  }}
                />
              ))}
              <FileUpload
                key={`edit-new-${watchedAttachments.length}`}
                kind={`edit-att-new-${watchedAttachments.length}`}
                value={null}
                onChange={(id: string | null) =>
                  id && setValue("attachment_file_ids", [...watchedAttachments, id])
                }
                label={t("add_attachment")}
              />
            </div>
          </div>
        )}
    </>
  );
}
