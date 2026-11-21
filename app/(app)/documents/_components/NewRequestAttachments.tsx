"use client";

import { Label } from "@/components/ui/label";
import FileUpload from "@/components/shared/FileUpload";
import { Paperclip } from "lucide-react";
import { NewDocumentRequestState } from "../_lib/useNewDocumentRequest";

export function NewRequestAttachments({ state }: { state: NewDocumentRequestState }) {
  const { watchedRequestType, t, watchedAttachments, setValue } = state;
  return (
    <>
      {watchedRequestType !== "return_ticket" &&
        watchedRequestType !== "update_passport" &&
        watchedRequestType !== "iqomah_renewal" &&
        watchedRequestType !== "letter_of_enrollment" && (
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
                  kind={`attachment-${idx}`}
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
                key={`new-${watchedAttachments.length}`}
                kind={`attachment-new-${watchedAttachments.length}`}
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
