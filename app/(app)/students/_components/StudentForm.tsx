"use client";

import { useState } from "react";
import { Controller } from "react-hook-form";
import { ChevronDown, CreditCard, GraduationCap, Loader2, User } from "lucide-react";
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
import { DialogFooter } from "@/components/ui/dialog";
import { COUNTRIES, getCountryLabel } from "@/constants/countries";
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
      className="space-y-4 pt-1"
      data-testid="student-form"
    >
      <input type="hidden" {...register("residency_type")} />

      {/* Section 1: Identity & Contact */}
      <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3.5">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-primary" />
          <span>{t("students_form_sec_identity")}</span>
        </h3>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("arabic_name")} <span className="text-destructive">*</span>
            </Label>
            <Input
              dir="rtl"
              {...register("arabicName")}
              className={`bg-white text-start ${errors.arabicName ? "border-destructive" : ""}`}
              data-testid="student-arabic-name"
            />
            {errors.arabicName && (
              <p className="type-meta text-destructive">{errors.arabicName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("english_name")} <span className="text-destructive">*</span>
            </Label>
            <Input
              dir="ltr"
              {...register("englishName")}
              className={`bg-white text-start ${errors.englishName ? "border-destructive" : ""}`}
              data-testid="student-english-name"
            />
            {errors.englishName && (
              <p className="type-meta text-destructive">{errors.englishName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("university_id")} <span className="text-destructive">*</span>
            </Label>
            <Input
              dir="ltr"
              {...register("universityId")}
              className={`bg-white text-start tabular-nums ${
                errors.universityId ? "border-destructive" : ""
              }`}
              data-testid="student-university-id"
            />
            {errors.universityId && (
              <p className="type-meta text-destructive">{errors.universityId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("email")} <span className="text-destructive">*</span>
            </Label>
            <Input
              type="email"
              dir="ltr"
              {...register("email")}
              className={`bg-white text-start ${errors.email ? "border-destructive" : ""}`}
              data-testid="student-email"
            />
            {errors.email && <p className="type-meta text-destructive">{errors.email.message}</p>}
          </div>

          <Controller
            control={control}
            name="nationality"
            render={({ field }) => (
              <div className="space-y-1.5">
                <Label className="type-label font-medium text-slate-700">
                  {t("nationality")} <span className="text-destructive">*</span>
                </Label>
                <Select value={field.value || ""} onValueChange={field.onChange}>
                  <SelectTrigger
                    data-testid="nationality-select"
                    className={`bg-white ${errors.nationality ? "border-destructive" : ""}`}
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
                  <p className="type-meta text-destructive">{errors.nationality.message}</p>
                )}
              </div>
            )}
          />

          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("phone")} <span className="text-destructive">*</span>
            </Label>
            <Input
              type="tel"
              dir="ltr"
              {...register("phone")}
              className={`bg-white text-start tabular-nums ${
                errors.phone ? "border-destructive" : ""
              }`}
              data-testid="student-phone"
            />
            {errors.phone && <p className="type-meta text-destructive">{errors.phone.message}</p>}
          </div>
        </div>
      </section>

      {/* Section 2: Academic & Residence */}
      <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3.5">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 text-primary" />
          <span>{t("students_form_sec_residence")}</span>
        </h3>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Controller
            control={control}
            name="residenceStatus"
            render={({ field }) => (
              <div className="space-y-1.5">
                <Label className="type-label font-medium text-slate-700">
                  {t("residence_status")}
                </Label>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="bg-white" data-testid="residence-status-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INSIDE_SAKAN">{t("inside_sakan")}</SelectItem>
                    <SelectItem value="OUTSIDE_SAKAN">{t("outside_sakan")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          />

          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">{t("arrival_date")}</Label>
            <Input
              type="date"
              dir="ltr"
              className="bg-white text-start tabular-nums"
              {...register("arrivalDate")}
              data-testid="student-arrival-date"
            />
          </div>

          {watchedResidenceStatus === "INSIDE_SAKAN" ? (
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="type-label font-medium text-slate-700">{t("room_number")}</Label>
              <Input
                dir="ltr"
                {...register("room_number")}
                className={`bg-white text-start tabular-nums ${
                  errors.room_number ? "border-destructive" : ""
                }`}
                data-testid="student-room-number"
              />
              {errors.room_number && (
                <p className="type-meta text-destructive">{errors.room_number.message}</p>
              )}
            </div>
          ) : (
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="type-label font-medium text-slate-700">
                {t("residence_address")}
              </Label>
              <Input
                {...register("address")}
                className={`bg-white ${errors.address ? "border-destructive" : ""}`}
                data-testid="student-address"
              />
              {errors.address && (
                <p className="type-meta text-destructive">{errors.address.message}</p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Passport & Residency */}
      <section className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-3.5">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <CreditCard className="h-3.5 w-3.5 text-primary" />
          <span>{t("students_form_sec_documents")}</span>
        </h3>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="type-label font-medium text-slate-700">
              {t("passport")} <span className="text-destructive">*</span>
            </Label>
            <Input
              dir="ltr"
              {...register("passport_number")}
              className={`bg-white text-start tabular-nums ${
                errors.passport_number ? "border-destructive" : ""
              }`}
              data-testid="student-passport-number"
            />
            {errors.passport_number && (
              <p className="type-meta text-destructive">{errors.passport_number.message}</p>
            )}
          </div>

          <StudentFormRow state={state} />
        </div>
      </section>

      {/* Account Password (Create mode only) */}
      <div className="grid sm:grid-cols-2">
        <StudentAccountFields state={state} />
      </div>

      {/* Optional Fields Accordion (default closed) */}
      <div className="rounded-2xl border border-border-subtle bg-slate-50/50 overflow-hidden">
        <Button
          type="button"
          variant="ghost"
          shape="rounded"
          onClick={() => setOptionalOpen((o) => !o)}
          aria-expanded={optionalOpen}
          className="w-full justify-between rounded-none px-4 py-3 type-label font-semibold text-slate-700 hover:bg-slate-100/70"
          data-testid="optional-fields-toggle"
        >
          <span>{t("students_optional_fields")}</span>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
              optionalOpen ? "rotate-180" : ""
            }`}
          />
        </Button>

        {optionalOpen && (
          <div className="space-y-4 border-t border-border-subtle p-4 bg-white">
            {/* Academic Info */}
            <div className="rounded-2xl border border-border-subtle bg-slate-50/40 p-3.5 space-y-3">
              <p className="type-label font-semibold text-slate-600">{t("academic_info")}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <ProgramSelectField state={state} />

                <div className="space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("academic_year")}
                  </Label>
                  <Input
                    dir="ltr"
                    {...register("academicYear")}
                    className={`text-start tabular-nums bg-white ${
                      errors.academicYear ? "border-destructive" : ""
                    }`}
                    data-testid="student-academic-year"
                  />
                  {errors.academicYear && (
                    <p className="type-meta text-destructive">{errors.academicYear.message}</p>
                  )}
                </div>

                <Controller
                  control={control}
                  name="academicStatus"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label className="type-label font-medium text-slate-700">
                        {t("academic_status")}
                      </Label>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className="bg-white"
                          data-testid="academic-status-select"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVE">{t("status_active")}</SelectItem>
                          <SelectItem value="ON_LEAVE">{t("status_on_leave")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
              </div>
            </div>

            {/* Passport Document Group */}
            <div className="rounded-2xl border border-border-subtle bg-slate-50/40 p-3.5 space-y-3">
              <p className="type-label font-semibold text-slate-600">
                {t("students_passport_details")}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("students_passport_issue_date")}
                  </Label>
                  <Input
                    type="date"
                    dir="ltr"
                    className="text-start tabular-nums bg-white"
                    {...register("passport_issue_date")}
                    data-testid="student-passport-issue-date"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("passport_expiry")}
                  </Label>
                  <Input
                    type="date"
                    dir="ltr"
                    {...register("passport_expiry")}
                    className={`text-start tabular-nums bg-white ${
                      errors.passport_expiry ? "border-destructive" : ""
                    }`}
                    data-testid="student-passport-expiry"
                  />
                  {errors.passport_expiry && (
                    <p className="type-meta text-destructive">
                      {errors.passport_expiry.message}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("students_passport_issuing_office")}
                  </Label>
                  <Input
                    className="bg-white"
                    {...register("passport_issuing_office")}
                    data-testid="student-passport-issuing-office"
                  />
                </div>

                <Controller
                  control={control}
                  name="passport_file_id"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label className="type-label font-medium text-slate-700">
                        {t("passport_file")}
                      </Label>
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
            <div className="rounded-2xl border border-border-subtle bg-slate-50/40 p-3.5 space-y-3">
              <p className="type-label font-semibold text-slate-600">
                {t("students_identity_details")}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("students_identity_expiry_date")}
                  </Label>
                  <Input
                    type="date"
                    dir="ltr"
                    {...register("residency_expiry")}
                    className={`text-start tabular-nums bg-white ${
                      errors.residency_expiry ? "border-destructive" : ""
                    }`}
                    data-testid="student-residency-expiry"
                  />
                  {errors.residency_expiry && (
                    <p className="type-meta text-destructive">
                      {errors.residency_expiry.message}
                    </p>
                  )}
                </div>

                <Controller
                  control={control}
                  name="residency_file_id"
                  render={({ field }) => (
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label className="type-label font-medium text-slate-700">
                        {t("students_identity_scan")}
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
            <div className="rounded-2xl border border-border-subtle bg-slate-50/40 p-3.5 space-y-3">
              <p className="type-label font-semibold text-slate-600">
                {t("students_university_card")}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("students_issue_date")}
                  </Label>
                  <Input
                    type="date"
                    dir="ltr"
                    className="text-start tabular-nums bg-white"
                    {...register("university_card_issue_date")}
                    data-testid="student-university-card-issue-date"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="type-label font-medium text-slate-700">
                    {t("students_expiry_date")}
                  </Label>
                  <Input
                    type="date"
                    dir="ltr"
                    className="text-start tabular-nums bg-white"
                    {...register("university_card_expiry")}
                    data-testid="student-university-card-expiry"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="pillSecondary"
          onClick={() => setOpen(false)}
          disabled={saving}
          className="w-full sm:w-auto"
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          variant="pillPrimary"
          disabled={saving}
          className="w-full sm:w-auto gap-1.5"
          data-testid="student-submit"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{t("save")}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
