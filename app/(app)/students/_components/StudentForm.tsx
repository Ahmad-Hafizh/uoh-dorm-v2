"use client";

import { useState } from "react";
import { Controller } from "react-hook-form";
import { ChevronDown, Loader2 } from "lucide-react";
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
import FileUpload from "@/components/shared/FileUpload";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentAccountFields } from "./StudentAccountFields";
import { ProgramSelectField } from "./ProgramSelectField";
import { StudentFormRow } from "./StudentFormRow";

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
  } = state;
  const [optionalOpen, setOptionalOpen] = useState(false);

  return (
    <form
      onSubmit={handleSubmit(onFormSubmit)}
      className="grid gap-4 sm:grid-cols-2 pt-2"
      data-testid="student-form"
    >
      <input type="hidden" {...register("residency_type")} />

      {/* ─── Identity & Contact ─── */}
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
          {t("email")} <span className="text-destructive">*</span>
        </Label>
        <Input
          type="email"
          {...register("email")}
          className={errors.email ? "border-destructive" : ""}
          data-testid="student-email"
        />
        {errors.email && (
          <p className="text-[11px] text-destructive">{errors.email.message}</p>
        )}
      </div>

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

      {/* ─── Housing & Arrival ─── */}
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

      {watchedResidenceStatus === "INSIDE_SAKAN" ? (
        <div className="sm:col-span-2 space-y-1.5">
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
      ) : (
        <div className="sm:col-span-2 space-y-1.5">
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
      )}

      {/* ─── Official Documents (Required Numbers) ─── */}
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

      <StudentFormRow state={state} />

      {/* ─── Account Password (Create mode only: Switch + Peek) ─── */}
      <StudentAccountFields state={state} />

      {/* ─── Optional Fields Accordion (default closed) ─── */}
      <div className="sm:col-span-2 rounded-lg border bg-muted/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setOptionalOpen((o) => !o)}
          aria-expanded={optionalOpen}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/40 transition-colors"
          data-testid="optional-fields-toggle"
        >
          <span>{lang === "ar" ? "حقول اختيارية" : "Optional Fields"}</span>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
              optionalOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {optionalOpen && (
          <div className="space-y-4 border-t p-3.5 bg-background">
            {/* Academic Info */}
            <div className="rounded-md border p-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {lang === "ar" ? "البيانات الأكاديمية" : "Academic Info"}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <ProgramSelectField state={state} />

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

                <Controller
                  control={control}
                  name="academicStatus"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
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
              </div>
            </div>

            {/* Passport Document Group */}
            <div className="rounded-md border p-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {lang === "ar" ? "بيانات الجواز" : "Passport Details"}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {lang === "ar" ? "تاريخ إصدار الجواز" : "Passport Issue Date"}
                  </Label>
                  <Input
                    type="date"
                    {...register("passport_issue_date")}
                    data-testid="student-passport-issue-date"
                  />
                </div>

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

                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs">
                    {lang === "ar" ? "جهة إصدار الجواز" : "Passport Issuing Office"}
                  </Label>
                  <Input
                    {...register("passport_issuing_office")}
                    data-testid="student-passport-issuing-office"
                  />
                </div>

                <Controller
                  control={control}
                  name="passport_file_id"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label className="text-xs">{t("passport_file")}</Label>
                      <FileUpload
                        kind="passport"
                        value={field.value ?? null}
                        onChange={field.onChange}
                        label={t("upload")}
                      />
                    </div>
                  )}
                />
              </div>
            </div>

            {/* Residency / Identity Document Group */}
            <div className="rounded-md border p-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {lang === "ar"
                  ? "بيانات الهوية (إقامة / زائر)"
                  : "Identity / Residency Details"}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-1.5">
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

                <Controller
                  control={control}
                  name="residency_file_id"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label className="text-xs">
                        {lang === "ar"
                          ? "صورة الهوية (إقامة / زائر)"
                          : "Identity Document Scan"}
                      </Label>
                      <FileUpload
                        kind="iqomah"
                        value={field.value ?? null}
                        onChange={field.onChange}
                        label={t("upload")}
                      />
                    </div>
                  )}
                />
              </div>
            </div>

            {/* University Card Document Group */}
            <div className="rounded-md border p-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {lang === "ar" ? "البطاقة الجامعية" : "University Card"}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {lang === "ar" ? "تاريخ الإصدار" : "Issue Date"}
                  </Label>
                  <Input
                    type="date"
                    {...register("university_card_issue_date")}
                    data-testid="student-university-card-issue-date"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {lang === "ar" ? "تاريخ الانتهاء" : "Expiry Date"}
                  </Label>
                  <Input
                    type="date"
                    {...register("university_card_expiry")}
                    data-testid="student-university-card-expiry"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving} data-testid="student-submit">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
