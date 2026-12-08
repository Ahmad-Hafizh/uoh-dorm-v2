"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { CalendarOff, Laptop, Loader2, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import {
  ALL_DAYS,
  getNextOccurrenceDateInRiyadh,
  isOnlineScheduleEntry,
} from "@/lib/schedule/time";
import {
  SCHEDULE_EXCEPTION_TYPES,
  SCHEDULE_SESSION_TYPES,
  type ScheduleExceptionTypeValue,
} from "@/lib/schedule/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ManualEntryFormValues, ScheduleEntryDto } from "../_lib/types";
import {
  customZodResolver,
  DAY_LABEL_KEYS,
  ENTRY_COLOR_PRESETS,
  manualEntryFormSchema,
  SESSION_TYPE_KEYS,
} from "../_lib/utils";

interface ManualClassDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEntry: ScheduleEntryDto | null;
  saving: boolean;
  exceptionBusy?: boolean;
  onSubmit: (values: ManualEntryFormValues, editId?: string | null) => Promise<boolean>;
  onDelete: (entryId: string) => Promise<boolean>;
  onAddException?: (params: {
    entryId: string;
    date: string;
    type: ScheduleExceptionTypeValue;
    reason?: string | null;
  }) => Promise<boolean>;
  onDeleteException?: (exceptionId: string, entryId: string) => Promise<boolean>;
}

const DEFAULT_VALUES: ManualEntryFormValues = {
  courseName: "",
  courseCode: "",
  crn: "",
  section: "",
  creditHours: "",
  sessionType: "LECTURE",
  dayOfWeek: "SUNDAY",
  startTime: "08:00",
  endTime: "09:50",
  building: "",
  room: "",
  campus: "",
  isOnline: false,
  instructor: "",
  color: "",
};

export function ManualClassDialog({
  open,
  onOpenChange,
  editingEntry,
  saving,
  exceptionBusy = false,
  onSubmit,
  onDelete,
  onAddException,
  onDeleteException,
}: ManualClassDialogProps) {
  const { t, dir } = useI18n();

  const [exDraft, setExDraft] = useState<{
    entryId: string | null;
    date: string;
    type: ScheduleExceptionTypeValue;
    reason: string;
  }>({
    entryId: null,
    date: "",
    type: "CANCELLED",
    reason: "",
  });

  const defaultExDate = editingEntry ? getNextOccurrenceDateInRiyadh(editingEntry.dayOfWeek) : "";
  const isCurrentExDraft = exDraft.entryId === (editingEntry?.id ?? null);
  const exDate = isCurrentExDraft ? exDraft.date : defaultExDate;
  const exType: ScheduleExceptionTypeValue = isCurrentExDraft ? exDraft.type : "CANCELLED";
  const exReason = isCurrentExDraft ? exDraft.reason : "";

  const updateExDraft = (
    patch: Partial<{ date: string; type: ScheduleExceptionTypeValue; reason: string }>,
  ) => {
    setExDraft({
      entryId: editingEntry?.id ?? null,
      date: patch.date ?? exDate,
      type: patch.type ?? exType,
      reason: patch.reason ?? exReason,
    });
  };

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<ManualEntryFormValues>({
    resolver: customZodResolver(manualEntryFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const watchedDay = useWatch({ control, name: "dayOfWeek" });
  const watchedType = useWatch({ control, name: "sessionType" });
  const watchedColor = useWatch({ control, name: "color" });
  const watchedBuilding = useWatch({ control, name: "building" });
  const watchedRoom = useWatch({ control, name: "room" });
  const watchedCampus = useWatch({ control, name: "campus" });
  const watchedIsOnline = useWatch({ control, name: "isOnline" });

  const isOnline = isOnlineScheduleEntry({
    isOnline: watchedIsOnline,
    building: watchedBuilding,
    room: watchedRoom,
    campus: watchedCampus,
  });

  const handleToggleOnline = (checked: boolean) => {
    setValue("isOnline", checked, { shouldDirty: true });
  };

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      reset({
        courseName: editingEntry.courseName,
        courseCode: editingEntry.courseCode ?? "",
        crn: editingEntry.crn ?? "",
        section: editingEntry.section ?? "",
        creditHours: editingEntry.creditHours != null ? String(editingEntry.creditHours) : "",
        sessionType: editingEntry.sessionType,
        dayOfWeek: editingEntry.dayOfWeek,
        startTime: editingEntry.startTime,
        endTime: editingEntry.endTime,
        building: editingEntry.building ?? "",
        room: editingEntry.room ?? "",
        campus: editingEntry.campus ?? "",
        isOnline: Boolean(editingEntry.isOnline),
        instructor: editingEntry.instructor ?? "",
        color: editingEntry.color ?? "",
      });
    } else {
      reset(DEFAULT_VALUES);
    }
  }, [editingEntry, open, reset]);

  const handleAddSingleDateException = async () => {
    if (!editingEntry || !onAddException || !exDate) return;
    const ok = await onAddException({
      entryId: editingEntry.id,
      date: exDate,
      type: exType,
      reason: exReason.trim() || null,
    });
    if (ok) {
      updateExDraft({ reason: "" });
    }
  };

  const handleFormSubmit = handleSubmit(async (values) => {
    await onSubmit(values, editingEntry?.id ?? null);
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent
        className="w-[calc(100vw-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl"
        data-testid="manual-class-dialog"
      >
        <DialogHeader className="text-start">
          <DialogTitle className="text-lg font-semibold text-slate-900">
            {editingEntry ? t("sched_edit_class_title") : t("sched_add_class_title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {t("sched_manual_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sched-course-name">
              {t("sched_field_course_name")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="sched-course-name"
              placeholder={t("sched_placeholder_course_name")}
              {...register("courseName")}
            />
            {errors.courseName?.message && (
              <p className="text-xs text-rose-600">{t(errors.courseName.message)}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="sched-course-code">{t("sched_field_course_code")}</Label>
              <Input
                id="sched-course-code"
                dir="ltr"
                placeholder="SHAR 220"
                {...register("courseCode")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sched-crn">{t("sched_field_crn")}</Label>
              <Input id="sched-crn" dir="ltr" placeholder="42460" {...register("crn")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sched-section">{t("sched_field_section")}</Label>
              <Input id="sched-section" dir="ltr" placeholder="006" {...register("section")} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t("sched_field_day")}</Label>
              <Select
                dir={dir}
                value={watchedDay}
                onValueChange={(v) => setValue("dayOfWeek", v as ManualEntryFormValues["dayOfWeek"])}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_DAYS.map((day) => (
                    <SelectItem key={day} value={day}>
                      {t(DAY_LABEL_KEYS[day].full)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sched-start-time">
                {t("sched_field_start_time")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="sched-start-time"
                type="time"
                dir="ltr"
                {...register("startTime")}
              />
              {errors.startTime?.message && (
                <p className="text-xs text-rose-600">{t(errors.startTime.message)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sched-end-time">
                {t("sched_field_end_time")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="sched-end-time"
                type="time"
                dir="ltr"
                {...register("endTime")}
              />
              {errors.endTime?.message && (
                <p className="text-xs text-rose-600">{t(errors.endTime.message)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("sched_field_session_type")}</Label>
              <Select
                dir={dir}
                value={watchedType}
                onValueChange={(v) =>
                  setValue("sessionType", v as ManualEntryFormValues["sessionType"])
                }
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCHEDULE_SESSION_TYPES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {t(SESSION_TYPE_KEYS[st].full)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sched-credits">{t("sched_field_credits")}</Label>
              <Input
                id="sched-credits"
                type="number"
                step="0.5"
                min="0"
                max="30"
                dir="ltr"
                placeholder="3"
                {...register("creditHours")}
              />
              {errors.creditHours?.message && (
                <p className="text-xs text-rose-600">{t(errors.creditHours.message)}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-100 text-sky-700">
                <Laptop className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 text-start">
                <Label htmlFor="sched-online-switch" className="text-xs font-semibold text-slate-900 cursor-pointer">
                  {t("sched_online_class_toggle")}
                </Label>
                <p className="text-[11px] text-slate-500">
                  {t("sched_online_class_desc")}
                </p>
              </div>
            </div>
            <Switch
              id="sched-online-switch"
              checked={isOnline}
              onCheckedChange={handleToggleOnline}
              data-testid="manual-class-online-switch"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="sched-building">{t("sched_field_building")}</Label>
              <Input
                id="sched-building"
                placeholder="SHAR-M"
                {...register("building")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sched-room">{t("sched_field_room")}</Label>
              <Input
                id="sched-room"
                dir="ltr"
                placeholder="247"
                {...register("room")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sched-campus">{t("sched_field_campus")}</Label>
              <Input id="sched-campus" placeholder="Shariah - Male" {...register("campus")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sched-instructor">{t("sched_field_instructor")}</Label>
            <Input
              id="sched-instructor"
              placeholder={t("sched_placeholder_instructor")}
              {...register("instructor")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t("sched_field_color")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setValue("color", "")}
                className={cn(
                  "h-7 rounded-full border px-2.5 text-xs font-medium transition-colors",
                  !watchedColor
                    ? "border-primary bg-blue-50 text-primary"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {t("sched_color_auto")}
              </button>
              {ENTRY_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={preset.id}
                  onClick={() => setValue("color", preset.id)}
                  className={cn(
                    "h-7 w-7 rounded-full transition-transform",
                    preset.swatch,
                    watchedColor === preset.id && "ring-2 ring-offset-2 ring-slate-900 scale-105",
                  )}
                />
              ))}
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {editingEntry && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={saving}
                  onClick={() => void onDelete(editingEntry.id)}
                  className="w-full sm:w-auto gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("delete")}</span>
                </Button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto gap-1.5"
                data-testid="manual-class-save-btn"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </div>
          </DialogFooter>
        </form>

        {/* Single-Date Change (Cancel / Move Online) — only for saved entries */}
        {editingEntry && onAddException && onDeleteException && (
          <div
            className="mt-2 border-t border-slate-200 pt-4 space-y-3"
            data-testid="class-single-date-exception-section"
          >
            <div className="flex items-start gap-2.5 text-start">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
                <CalendarOff className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900">
                  {t("sched_ex_section_title")}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {t("sched_ex_section_desc")}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1 text-start">
                  <Label htmlFor="sched-ex-date" className="text-[11px]">
                    {t("sched_ex_date_label")}
                  </Label>
                  <Input
                    id="sched-ex-date"
                    type="date"
                    dir="ltr"
                    value={exDate}
                    onChange={(e) => updateExDraft({ date: e.target.value })}
                    className="h-8 text-xs bg-white"
                    data-testid="class-exception-date-input"
                  />
                </div>
                <div className="space-y-1 text-start">
                  <Label className="text-[11px]">{t("sched_ex_type_label")}</Label>
                  <Select
                    dir={dir}
                    value={exType}
                    onValueChange={(v) => updateExDraft({ type: v as ScheduleExceptionTypeValue })}
                  >
                    <SelectTrigger className="h-8 rounded-lg bg-white text-xs" data-testid="class-exception-type-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SCHEDULE_EXCEPTION_TYPES.map((typeVal) => (
                        <SelectItem key={typeVal} value={typeVal}>
                          {typeVal === "CANCELLED"
                            ? t("sched_ex_type_cancelled")
                            : t("sched_ex_type_online")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1 text-start">
                  <Label htmlFor="sched-ex-reason" className="text-[11px]">
                    {t("sched_ex_reason_label")}
                  </Label>
                  <Input
                    id="sched-ex-reason"
                    value={exReason}
                    onChange={(e) => updateExDraft({ reason: e.target.value })}
                    placeholder={t("sched_ex_reason_placeholder")}
                    maxLength={200}
                    className="h-8 text-xs bg-white"
                    data-testid="class-exception-reason-input"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="pillSecondary"
                  disabled={exceptionBusy || !exDate}
                  onClick={() => void handleAddSingleDateException()}
                  className="h-8 shrink-0 gap-1 text-xs"
                  data-testid="class-exception-add-btn"
                >
                  {exceptionBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{t("sched_ex_add_btn")}</span>
                </Button>
              </div>
            </div>

            <div className="space-y-1.5 text-start">
              <p className="text-[11px] font-semibold text-slate-600">
                {t("sched_ex_active_list")} ({editingEntry.exceptions?.length ?? 0})
              </p>
              {!editingEntry.exceptions || editingEntry.exceptions.length === 0 ? (
                <p className="text-[11px] text-slate-400">{t("sched_ex_empty")}</p>
              ) : (
                <div className="space-y-1.5">
                  {editingEntry.exceptions.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                        <span dir="ltr" className="font-mono font-semibold text-slate-800 tabular-nums">
                          {ex.date}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            ex.type === "CANCELLED"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-sky-50 text-sky-700 border border-sky-200",
                          )}
                        >
                          {ex.type === "CANCELLED"
                            ? t("sched_ex_type_cancelled")
                            : t("sched_ex_type_online")}
                        </span>
                        {ex.reason && (
                          <span className="text-[11px] text-slate-500 truncate max-w-[240px]">
                            — {ex.reason}
                          </span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={exceptionBusy}
                        onClick={() => void onDeleteException(ex.id, editingEntry.id)}
                        aria-label={t("delete")}
                        className="h-7 w-7 shrink-0 text-slate-400 hover:text-rose-600"
                        data-testid={`class-exception-delete-${ex.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
