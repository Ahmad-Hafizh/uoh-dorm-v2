"use client";

import { Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { AlertTriangle, Loader2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { PERMISSION_TYPES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function PermissionForm({
  mode,
  state,
}: {
  mode: "new" | "edit";
  state: PermissionsPageState;
}) {
  const isEdit = mode === "edit";
  const {
    t,
    lang,
    isStaff,
    saving,
    isIqomahExpiringSoon,
    studentEditTarget,
    setOpenNew,
    setStudentEditTarget,
    students,
    selectedStudentId,
    setSelectedStudentId,
    staffInitialStatus,
    setStaffInitialStatus,
    staffInitialNote,
    setStaffInitialNote,
    staffRequireGeofence,
    setStaffRequireGeofence,
    handleSubmit,
    onSubmit,
    control,
    watchedType,
    register,
    watchedTicket,
    setValue,
    errors,
    handleSubmitEdit,
    onSubmitStudentEdit,
    controlEdit,
    watchedEditType,
    registerEdit,
    watchedEditTicket,
    setValueEdit,
    errorsEdit,
  } = state;

  if (isEdit && !studentEditTarget) return null;

  const activeControl = isEdit ? controlEdit : control;
  const activeRegister = isEdit ? registerEdit : register;
  const activeErrors = isEdit ? errorsEdit : errors;
  const activeType = isEdit ? watchedEditType : watchedType;
  const activeTicket = isEdit ? watchedEditTicket : watchedTicket;
  const activeSetValue = isEdit ? setValueEdit : setValue;
  const formSubmit = isEdit ? handleSubmitEdit(onSubmitStudentEdit) : handleSubmit(onSubmit);
  const handleCancel = () => (isEdit ? setStudentEditTarget(null) : setOpenNew(false));

  return (
    <form
      onSubmit={formSubmit}
      className="space-y-4 pt-2"
      data-testid={isEdit ? "student-edit-form" : "permission-form"}
    >
      {/* Staff/Admin: Select Student on whose behalf this permission is created */}
      {!isEdit && state.canApprovePermissions && (
        <div className="space-y-1.5">
          <Label>
            {t("student")} <span className="text-rose-600">*</span>
          </Label>
          <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
            <SelectTrigger data-testid="permission-student-select">
              <SelectValue
                placeholder={lang === "ar" ? "اختر الطالب..." : "Select student..."}
              />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {students.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  <span>{s.full_name}</span>
                  {s.room_number ? (
                    <span className="ms-2 text-xs text-slate-400 tabular-nums">
                      ({s.room_number})
                    </span>
                  ) : null}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Permission Type Selection */}
      <div className="space-y-1.5">
        <Label>{t("permission_type")}</Label>
        <Controller
          control={activeControl}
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

      {/* CRITICAL: Iqomah 3-month Alert for VACATION (new permission) */}
      {!isEdit && activeType === "VACATION" && isIqomahExpiringSoon && (
        <Alert variant="warning" size="slim">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="font-semibold text-amber-900">{t("warning")}</AlertTitle>
          <AlertDescription className="mt-1 text-xs leading-relaxed text-amber-800">
            {t("iqomah_3month_warning")}
          </AlertDescription>
        </Alert>
      )}

      {/* Dynamic Fields for OUT_OF_TOWN */}
      {activeType === "OUT_OF_TOWN" && (
        <div className="space-y-4 rounded-2xl border border-border-subtle bg-slate-50/70 p-3.5">
          <div className="space-y-1.5">
            <Label>
              {t("destination")} <span className="text-rose-600">*</span>
            </Label>
            <Input
              placeholder={t("perm_destination_placeholder")}
              {...activeRegister("destination")}
            />
            {activeErrors.destination && (
              <p className="text-xs text-rose-600">{activeErrors.destination.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{t("transportation_mode")}</Label>
            <Controller
              control={activeControl}
              name="transportation_mode"
              render={({ field }) => (
                <Select value={field.value || "bus"} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bus">{t("transport_bus")}</SelectItem>
                    <SelectItem value="train">{t("transport_train")}</SelectItem>
                    <SelectItem value="flight">{t("transport_flight")}</SelectItem>
                    <SelectItem value="car">{t("transport_car")}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      )}

      {/* Dynamic Fields for OVERNIGHT */}
      {activeType === "OVERNIGHT" && (
        <div className="space-y-4 rounded-2xl border border-border-subtle bg-slate-50/70 p-3.5">
          <div className="space-y-1.5">
            <Label>
              {t("overnight_address")} <span className="text-rose-600">*</span>
            </Label>
            <Input
              placeholder={t("perm_overnight_address_placeholder")}
              {...activeRegister("overnight_address")}
            />
            {activeErrors.overnight_address && (
              <p className="text-xs text-rose-600">{activeErrors.overnight_address.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>
              {t("emergency_contact")}{" "}
              <span className="text-xs font-normal text-muted-foreground">({t("optional")})</span>
            </Label>
            <Input
              dir="ltr"
              className="text-start tabular-nums"
              placeholder={t("perm_emergency_contact_placeholder")}
              {...activeRegister("emergency_contact")}
            />
          </div>
        </div>
      )}

      {/* Dynamic Fields for VACATION */}
      {activeType === "VACATION" && (
        <div className="space-y-4 rounded-2xl border border-border-subtle bg-slate-50/70 p-3.5">
          <div className="space-y-1.5">
            <Label>{t("destination")}</Label>
            <Input
              placeholder={t("perm_vacation_destination_placeholder")}
              {...activeRegister("destination")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("ticket_attachment")}</Label>
            <FileUpload
              kind="permission_ticket"
              value={activeTicket || null}
              onChange={(id) => activeSetValue("ticket_attachment_id", id)}
              label={t("upload_ticket")}
              accept="image/*,.pdf"
            />
          </div>
        </div>
      )}

      {/* Dates */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>
            {t("start_date")} <span className="text-rose-600">*</span>
          </Label>
          <Input
            type="date"
            dir="ltr"
            className="text-start tabular-nums"
            required
            {...activeRegister("start_date")}
          />
          {activeErrors.start_date && (
            <p className="text-xs text-rose-600">{activeErrors.start_date.message}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label>
            {t("end_date")} <span className="text-rose-600">*</span>
          </Label>
          <Input
            type="date"
            dir="ltr"
            className="text-start tabular-nums"
            required
            {...activeRegister("end_date")}
          />
          {activeErrors.end_date && (
            <p className="text-xs text-rose-600">{activeErrors.end_date.message}</p>
          )}
        </div>
      </div>

      {/* Reason */}
      <div className="space-y-1.5">
        <Label>
          {t("reason")} <span className="text-rose-600">*</span>
        </Label>
        <Textarea
          required
          rows={3}
          placeholder={t("perm_reason_placeholder")}
          {...activeRegister("reason")}
        />
        {activeErrors.reason && (
          <p className="text-xs text-rose-600">{activeErrors.reason.message}</p>
        )}
      </div>

      {/* Staff/Admin: Initial Status & Optional Admin Note */}
      {!isEdit && isStaff && (
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-slate-50/70 p-3.5">
          <div className="space-y-1.5">
            <Label>{t("status")}</Label>
            <Select
              value={staffInitialStatus}
              onValueChange={(v) => setStaffInitialStatus(v as "APPROVED" | "PENDING" | "ACTIVE")}
            >
              <SelectTrigger data-testid="permission-initial-status-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="APPROVED">{t("APPROVED")}</SelectItem>
                <SelectItem value="ACTIVE">{t("ACTIVE")}</SelectItem>
                <SelectItem value="PENDING">{t("PENDING")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>
              {t("admin_note")}{" "}
              <span className="text-xs font-normal text-muted-foreground">({t("optional")})</span>
            </Label>
            <Textarea
              rows={2}
              value={staffInitialNote}
              onChange={(e) => setStaffInitialNote(e.target.value)}
              placeholder={
                lang === "ar" ? "ملاحظة إدارية اختيارية..." : "Optional admin note..."
              }
            />
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">
                {lang === "ar"
                  ? "تفعيل التحقق الجغرافي (GPS) عند العودة"
                  : "Require GPS Geofence on Return"}
              </div>
              <p className="text-[0.6875rem] text-slate-500">
                {lang === "ar"
                  ? "افتراضياً معطّل — فعّله إذا أردت التحقق من الموقع عند العودة."
                  : "Off by default — enable if GPS return verification is required."}
              </p>
            </div>
            <Switch
              checked={staffRequireGeofence}
              onCheckedChange={setStaffRequireGeofence}
              aria-label={
                lang === "ar"
                  ? "تفعيل التحقق الجغرافي عند العودة"
                  : "Require GPS Geofence on Return"
              }
              data-testid="perm-create-geofence-switch"
            />
          </div>
        </div>
      )}

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleCancel}
          disabled={saving}
          className="w-full sm:w-auto"
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto"
          data-testid={isEdit ? "student-edit-submit" : "permission-submit"}
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{isEdit ? t("perm_saving") : t("perm_submitting")}</span>
            </>
          ) : isEdit ? (
            t("save_changes")
          ) : (
            t("submit")
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
