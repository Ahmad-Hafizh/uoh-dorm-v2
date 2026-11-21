"use client";

import { Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DialogFooter } from "@/components/ui/dialog";
import FileUpload from "@/components/shared/FileUpload";
import { PERMISSION_TYPES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";
import { EditPermissionDestinationFields } from "./EditPermissionDestinationFields";
import { EditPermissionOvernightFields } from "./EditPermissionOvernightFields";

export function EditPermissionForm({ state }: { state: PermissionsPageState }) {
  const {
    studentEditTarget,
    handleSubmitEdit,
    onSubmitStudentEdit,
    t,
    controlEdit,
    watchedEditType,
    registerEdit,
    watchedEditTicket,
    setValueEdit,
    errorsEdit,
    setStudentEditTarget,
    saving,
  } = state;
  return (
    <>
      {studentEditTarget && (
        <form
          onSubmit={handleSubmitEdit(onSubmitStudentEdit)}
          className="space-y-4 pt-2"
          data-testid="student-edit-form"
        >
          {/* Permission Type Selection */}
          <div className="space-y-1.5">
            <Label>{t("permission_type")}</Label>
            <Controller
              control={controlEdit}
              name="permission_type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERMISSION_TYPES.map((typeKey) => (
                      <SelectItem key={typeKey} value={typeKey}>
                        {t(typeKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Dynamic Fields for OUT_OF_TOWN */}
          <EditPermissionDestinationFields state={state} />

          {/* Dynamic Fields for OVERNIGHT */}
          <EditPermissionOvernightFields state={state} />

          {/* Dynamic Fields for VACATION */}
          {watchedEditType === "VACATION" && (
            <div className="space-y-4 rounded-lg bg-slate-50/70 p-3 border border-slate-200">
              <div className="space-y-1.5">
                <Label>{t("destination")}</Label>
                <Input placeholder="e.g. Home Country / City" {...registerEdit("destination")} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("ticket_attachment")}</Label>
                <FileUpload
                  kind="permission_ticket"
                  value={watchedEditTicket || null}
                  onChange={(id) => setValueEdit("ticket_attachment_id", id)}
                  label={t("upload_ticket")}
                  accept="image/*,.pdf"
                />
              </div>
            </div>
          )}

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>
                {t("start_date")} <span className="text-red-500">*</span>
              </Label>
              <Input type="date" required {...registerEdit("start_date")} />
              {errorsEdit.start_date && (
                <p className="text-xs text-red-500">{errorsEdit.start_date.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>
                {t("end_date")} <span className="text-red-500">*</span>
              </Label>
              <Input type="date" required {...registerEdit("end_date")} />
              {errorsEdit.end_date && (
                <p className="text-xs text-red-500">{errorsEdit.end_date.message}</p>
              )}
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <Label>
              {t("reason")} <span className="text-red-500">*</span>
            </Label>
            <Textarea required rows={3} {...registerEdit("reason")} />
            {errorsEdit.reason && (
              <p className="text-xs text-red-500">{errorsEdit.reason.message}</p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setStudentEditTarget(null)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : t("save_changes")}
            </Button>
          </DialogFooter>
        </form>
      )}
    </>
  );
}
