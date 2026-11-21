"use client";

import { Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COUNTRIES, getCountryLabel } from "@/constants/countries";
import { DialogFooter } from "@/components/ui/dialog";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentAccountFields } from "./StudentAccountFields";
import { ProgramSelectField } from "./ProgramSelectField";
import { StudentFormRow } from "./StudentFormRow";
import { StudentFileFields } from "./StudentFileFields";

export function StudentForm({ state }: { state: StudentsPageState }) {
  const {
    handleSubmit,
    onFormSubmit,
    register,
    lang,
    t,
    errors,
    control,
    watchedResidenceStatus,
    setOpen,
    saving,
    editing,
  } = state;
  return (
    <form
      onSubmit={handleSubmit(onFormSubmit)}
      className="grid gap-4 sm:grid-cols-2 pt-2"
      data-testid="student-form"
    >
      <input type="hidden" {...register("residency_type")} />

      <StudentAccountFields state={state} />

      {/* Arabic Name & English Name */}
      <div className="space-y-1.5">
        <Label className="text-xs">
          {lang === "ar" ? "الاسم بالعربي" : t("arabic_name")}{" "}
          <span className="text-destructive">*</span>
        </Label>
        <Input
          {...register("arabicName")}
          className={errors.arabicName ? "border-destructive" : ""}
          data-testid="student-arabic-name"
        />
        {errors.arabicName && (
          <p className="text-[11px] text-destructive">
            {errors.arabicName.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">
          {lang === "ar" ? "الاسم بالإنجليزية" : t("english_name")}{" "}
          <span className="text-destructive">*</span>
        </Label>
        <Input
          {...register("englishName")}
          className={errors.englishName ? "border-destructive" : ""}
          data-testid="student-english-name"
        />
        {errors.englishName && (
          <p className="text-[11px] text-destructive">
            {errors.englishName.message}
          </p>
        )}
      </div>

      {/* University ID & Arrival Date */}
      <div className="space-y-1.5">
        <Label className="text-xs">
          {lang === "ar" ? "الرقم الجامعي" : t("university_id")}{" "}
          <span className="text-destructive">*</span>
        </Label>
        <Input
          {...register("universityId")}
          className={errors.universityId ? "border-destructive" : ""}
          data-testid="student-university-id"
        />
        {errors.universityId && (
          <p className="text-[11px] text-destructive">
            {errors.universityId.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">
          {lang === "ar" ? "تاريخ الوصول" : t("arrival_date")}
        </Label>
        <Input
          type="date"
          {...register("arrivalDate")}
          data-testid="student-arrival-date"
        />
      </div>

      {/* Academic Status Select (edit only) */}
      {editing && (
        <Controller
          control={control}
          name="academicStatus"
          render={({ field }) => (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {lang === "ar" ? "الحالة الأكاديمية" : t("academic_status")}
              </Label>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger data-testid="academic-status-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">
                    {lang === "ar" ? "منتظم (Active)" : t("status_active")}
                  </SelectItem>
                  <SelectItem value="ON_LEAVE">
                    {lang === "ar"
                      ? "مجاز / مؤجل (On Leave)"
                      : t("status_on_leave")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        />
      )}

      {/* Residence Status Select */}
      <Controller
        control={control}
        name="residenceStatus"
        render={({ field }) => (
          <div className="space-y-1.5">
            <Label className="text-xs">
              {lang === "ar" ? "حالة السكن" : t("residence_status")}
            </Label>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger data-testid="residence-status-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="INSIDE_SAKAN">
                  {lang === "ar"
                    ? "داخل السكن (Inside Dorm)"
                    : t("inside_sakan")}
                </SelectItem>
                <SelectItem value="OUTSIDE_SAKAN">
                  {lang === "ar"
                    ? "خارج السكن (Outside Dorm)"
                    : t("outside_sakan")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      />

      {/* Conditional: Room Number vs Address */}
      {watchedResidenceStatus === "INSIDE_SAKAN" ? (
        <div className="space-y-1.5">
          <Label className="text-xs">
            {lang === "ar" ? "رقم الغرفة" : t("room_number")}
          </Label>
          <Input
            {...register("room_number")}
            className={errors.room_number ? "border-destructive" : ""}
            data-testid="student-room-number"
          />
          {errors.room_number && (
            <p className="text-[11px] text-destructive">
              {errors.room_number.message}
            </p>
          )}
        </div>
      ) : editing ? (
        <div className="space-y-1.5">
          <Label className="text-xs">
            {lang === "ar" ? "عنوان السكن" : t("residence_address")}
          </Label>
          <Input
            {...register("address")}
            className={errors.address ? "border-destructive" : ""}
            data-testid="student-address"
          />
          {errors.address && (
            <p className="text-[11px] text-destructive">
              {errors.address.message}
            </p>
          )}
        </div>
      ) : (
        <div className="hidden sm:block" />
      )}

      {/* Nationality */}
      <Controller
        control={control}
        name="nationality"
        render={({ field }) => (
          <div className="space-y-1.5">
            <Label className="text-xs">
              {t("nationality")} <span className="text-destructive">*</span>
            </Label>
            <Select value={field.value || ""} onValueChange={field.onChange}>
              <SelectTrigger
                data-testid="nationality-select"
                className={errors.nationality ? "border-destructive" : ""}
              >
                <SelectValue placeholder="—">
                  {field.value ? getCountryLabel(field.value, lang) : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {COUNTRIES.map((c) => (
                  <SelectItem key={c.en} value={c.en}>
                    {lang === "ar" ? c.ar : c.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.nationality && (
              <p className="text-[11px] text-destructive">
                {errors.nationality.message}
              </p>
            )}
          </div>
        )}
      />

      {/* Academic Program & Year (edit only) */}
      {editing && <ProgramSelectField state={state} />}

      {editing && (
        <div className="space-y-1.5">
          <Label className="text-xs">
            {lang === "ar" ? "السنة الدراسية" : t("academic_year")}
          </Label>
          <Input
            {...register("academicYear")}
            className={errors.academicYear ? "border-destructive" : ""}
            data-testid="student-academic-year"
          />
          {errors.academicYear && (
            <p className="text-[11px] text-destructive">
              {errors.academicYear.message}
            </p>
          )}
        </div>
      )}

      {/* Phone & ID Details */}
      <div className="space-y-1.5">
        <Label className="text-xs">
          {t("phone")} <span className="text-destructive">*</span>
        </Label>
        <Input
          {...register("phone")}
          className={errors.phone ? "border-destructive" : ""}
          data-testid="student-phone"
        />
        {errors.phone && (
          <p className="text-[11px] text-destructive">{errors.phone.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">
          {t("passport")} <span className="text-destructive">*</span>
        </Label>
        <Input
          {...register("passport_number")}
          className={errors.passport_number ? "border-destructive" : ""}
          data-testid="student-passport-number"
        />
        {errors.passport_number && (
          <p className="text-[11px] text-destructive">
            {errors.passport_number.message}
          </p>
        )}
      </div>

      {editing && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("passport_expiry")}</Label>
          <Input
            type="date"
            {...register("passport_expiry")}
            className={errors.passport_expiry ? "border-destructive" : ""}
            data-testid="student-passport-expiry"
          />
          {errors.passport_expiry && (
            <p className="text-[11px] text-destructive">
              {errors.passport_expiry.message}
            </p>
          )}
        </div>
      )}

      {/* Identity Number with Auto-Detection & Real-time Badge */}
      <StudentFormRow state={state} />

      {editing && (
        <div className="space-y-1.5">
          <Label className="text-xs">
            {lang === "ar" ? "انتهاء صلاحية الهوية" : "Identity Expiry Date"}
          </Label>
          <Input
            type="date"
            {...register("residency_expiry")}
            className={errors.residency_expiry ? "border-destructive" : ""}
            data-testid="student-residency-expiry"
          />
          {errors.residency_expiry && (
            <p className="text-[11px] text-destructive">
              {errors.residency_expiry.message}
            </p>
          )}
        </div>
      )}

      {/* Admin Notes & Document Scans (edit only) */}
      {editing && (
        <div className="sm:col-span-2 space-y-1.5">
          <Label className="text-xs">
            {lang === "ar" ? "ملاحظات الإدارة" : t("admin_notes")}
          </Label>
          <Input
            {...register("adminNotes")}
            placeholder={
              lang === "ar" ? "ملاحظات إدارية خاصة بالطالب…" : "Admin notes..."
            }
            data-testid="student-admin-notes"
          />
        </div>
      )}
      {editing && <StudentFileFields state={state} />}

      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving} data-testid="student-submit">
          {saving ? "…" : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
