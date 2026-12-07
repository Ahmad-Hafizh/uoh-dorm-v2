"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Laptop, Loader2, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { ALL_DAYS, isOnlineScheduleEntry } from "@/lib/schedule/time";
import { SCHEDULE_SESSION_TYPES } from "@/lib/schedule/validation";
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
  onSubmit: (values: ManualEntryFormValues, editId?: string | null) => Promise<boolean>;
  onDelete: (entryId: string) => Promise<boolean>;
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
  instructor: "",
  color: "",
};

export function ManualClassDialog({
  open,
  onOpenChange,
  editingEntry,
  saving,
  onSubmit,
  onDelete,
}: ManualClassDialogProps) {
  const { t, dir } = useI18n();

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

  const isOnline = isOnlineScheduleEntry({
    building: watchedBuilding,
    room: watchedRoom,
    campus: watchedCampus,
  });

  const handleToggleOnline = (checked: boolean) => {
    if (checked) {
      const nextBuilding =
        watchedBuilding && isOnlineScheduleEntry({ building: watchedBuilding })
          ? watchedBuilding
          : "Online";
      setValue("building", nextBuilding, { shouldDirty: true });
      setValue("room", "", { shouldDirty: true });
    } else {
      if (isOnlineScheduleEntry({ building: watchedBuilding })) {
        setValue("building", "", { shouldDirty: true });
      }
      if (isOnlineScheduleEntry({ room: watchedRoom })) {
        setValue("room", "", { shouldDirty: true });
      }
      if (isOnlineScheduleEntry({ campus: watchedCampus })) {
        setValue("campus", "", { shouldDirty: true });
      }
    }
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
        instructor: editingEntry.instructor ?? "",
        color: editingEntry.color ?? "",
      });
    } else {
      reset(DEFAULT_VALUES);
    }
  }, [editingEntry, open, reset]);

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
                readOnly={isOnline}
                aria-disabled={isOnline}
                tabIndex={isOnline ? -1 : undefined}
                className={cn(isOnline && "pointer-events-none bg-slate-100 text-slate-500 opacity-75")}
                {...register("building")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sched-room">{t("sched_field_room")}</Label>
              <Input
                id="sched-room"
                dir="ltr"
                placeholder="247"
                readOnly={isOnline}
                aria-disabled={isOnline}
                tabIndex={isOnline ? -1 : undefined}
                className={cn(isOnline && "pointer-events-none bg-slate-100 text-slate-500 opacity-75")}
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
      </DialogContent>
    </Dialog>
  );
}
