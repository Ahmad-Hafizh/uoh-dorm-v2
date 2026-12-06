"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { FileText, Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { STATUSES } from "../_lib/constants";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function UpdateDocumentStatusDialog({ state }: { state: DocumentsPageState }) {
  const { edit, setEdit, t, submitEdit, saving } = state;
  return (
    <Dialog open={!!edit} onOpenChange={(o) => !saving && !o && setEdit(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("update_status")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("doc_update_status_dialog_desc")}
          </DialogDescription>
        </DialogHeader>
        {edit && (
          <form onSubmit={submitEdit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>{t("status")}</Label>
              <Select
                value={edit.status}
                onValueChange={(v) => edit && setEdit({ ...edit, status: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Upload Result File (Softcopy Letter of Enrollment when COMPLETED) */}
            {edit.request_type === "letter_of_enrollment" &&
              edit.dynamic_data?.delivery_method === "softcopy" &&
              (edit.status || "").toLowerCase() === "completed" && (
                <div
                  className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5"
                  data-testid="upload-result-file-section"
                >
                  <Label className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    <span>{t("upload_result_file")}</span>
                    <span className="text-rose-500">*</span>
                  </Label>
                  <FileUpload
                    kind="result-letter"
                    accept=".pdf,application/pdf"
                    value={edit.result_file_id || null}
                    onChange={(id: string | null) =>
                      edit && setEdit({ ...edit, result_file_id: id })
                    }
                    label={t("upload_result_file")}
                  />
                  {!edit.result_file_id && (
                    <p className="text-[11px] text-amber-700 font-medium">
                      {t("doc_softcopy_pdf_required")}
                    </p>
                  )}
                </div>
              )}

            <div className="space-y-1.5">
              <Label>{t("admin_note")}</Label>
              <Textarea
                rows={3}
                value={edit.admin_note || ""}
                onChange={(e) => edit && setEdit({ ...edit, admin_note: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEdit(null)}
                disabled={saving}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={
                  saving ||
                  (edit.request_type === "letter_of_enrollment" &&
                    edit.dynamic_data?.delivery_method === "softcopy" &&
                    (edit.status || "").toLowerCase() === "completed" &&
                    !edit.result_file_id)
                }
                data-testid="doc-update-submit"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("update")}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
