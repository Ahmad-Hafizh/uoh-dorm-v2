"use client";

import { Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DialogFooter } from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { PERMISSION_TYPES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";
import { NewPermissionDestinationFields } from "./NewPermissionDestinationFields";
import { NewPermissionOvernightFields } from "./NewPermissionOvernightFields";

export function NewPermissionForm({ state }: { state: PermissionsPageState }) {
  const {
    handleSubmit,
    onSubmit,
    t,
    control,
    watchedType,
    isIqomahExpiringSoon,
    register,
    watchedTicket,
    setValue,
    errors,
    setOpenNew,
    saving,
  } = state;
  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4 pt-2"
      data-testid="permission-form"
    >
      {/* Permission Type Selection */}
      <div className="space-y-1.5">
        <Label>{t("permission_type")}</Label>
        <Controller
          control={control}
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

      {/* CRITICAL FITUR: Iqomah 3-month Alert for VACATION */}
      {watchedType === "VACATION" && isIqomahExpiringSoon && (
        <Alert
          variant="destructive"
          className="border-amber-400 bg-amber-50 text-amber-950 [&>svg]:text-amber-600"
        >
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="font-semibold text-amber-900">{t("warning")}</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed mt-1 text-amber-800">
            {t("iqomah_3month_warning")}
          </AlertDescription>
        </Alert>
      )}

      {/* Dynamic Fields for OUT_OF_TOWN */}
      <NewPermissionDestinationFields state={state} />

      {/* Dynamic Fields for OVERNIGHT */}
      <NewPermissionOvernightFields state={state} />

      {/* Dynamic Fields for VACATION */}
      {watchedType === "VACATION" && (
        <div className="space-y-4 rounded-lg bg-slate-50/70 p-3 border border-slate-200">
          <div className="space-y-1.5">
            <Label>{t("destination")}</Label>
            <Input placeholder="e.g. Home Country / City" {...register("destination")} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("ticket_attachment")}</Label>
            <FileUpload
              kind="permission_ticket"
              value={watchedTicket || null}
              onChange={(id) => setValue("ticket_attachment_id", id)}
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
          <Input type="date" required {...register("start_date")} />
          {errors.start_date && <p className="text-xs text-red-500">{errors.start_date.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label>
            {t("end_date")} <span className="text-red-500">*</span>
          </Label>
          <Input type="date" required {...register("end_date")} />
          {errors.end_date && <p className="text-xs text-red-500">{errors.end_date.message}</p>}
        </div>
      </div>

      {/* Reason */}
      <div className="space-y-1.5">
        <Label>
          {t("reason")} <span className="text-red-500">*</span>
        </Label>
        <Textarea
          required
          rows={3}
          placeholder="Provide details about your leave..."
          {...register("reason")}
        />
        {errors.reason && <p className="text-xs text-red-500">{errors.reason.message}</p>}
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={() => setOpenNew(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving} data-testid="permission-submit">
          {saving ? "Submitting…" : t("submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
