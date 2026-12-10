"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function AcademicInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, editForm, setEditForm, canEditField, programs } = state;

  const showUniversityId = canEditField("allowUniversityId");
  const showArrivalDate = canEditField("allowArrivalDate");
  const showProgram = canEditField("allowProgramStudy");
  const showAcademicYear = canEditField("allowAcademicYear");

  if (!showUniversityId && !showArrivalDate && !showProgram && !showAcademicYear) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-slate-50/60 p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {t("academic_info")}
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        {showUniversityId && (
          <EditField
            label={t("university_id")}
            dir="ltr"
            value={editForm.universityId}
            onChange={(v) => setEditForm({ ...editForm, universityId: v })}
          />
        )}
        {showProgram && (
          <div className="space-y-1.5">
            <Label className="type-label font-semibold text-slate-700">{t("program")}</Label>
            <Select
              value={editForm.programStudy}
              onValueChange={(v) => setEditForm({ ...editForm, programStudy: v })}
            >
              <SelectTrigger className="w-full bg-white" data-testid="profile-program-select">
                <SelectValue placeholder={t("select_program")}>
                  {editForm.programStudy
                    ? (() => {
                        const found = programs.find(
                          (p) =>
                            p.id === editForm.programStudy ||
                            p.nameAr === editForm.programStudy ||
                            p.nameEn === editForm.programStudy,
                        );
                        if (!found) return editForm.programStudy;
                        return lang === "ar"
                          ? found.nameAr || found.nameEn
                          : found.nameEn || found.nameAr;
                      })()
                    : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {programs.map((p) => {
                  const primary = lang === "ar" ? p.nameAr || p.nameEn : p.nameEn;
                  const secondary = lang === "ar" ? p.nameEn : p.nameAr;
                  return (
                    <SelectItem key={p.id} value={p.nameEn}>
                      <span>{primary}</span>
                      {secondary && secondary !== primary && (
                        <span className="ms-1.5 text-[11px] text-slate-500 opacity-80">
                          ({secondary})
                        </span>
                      )}
                    </SelectItem>
                  );
                })}
                {editForm.programStudy &&
                  !programs.some(
                    (p) => p.nameEn === editForm.programStudy || p.nameAr === editForm.programStudy,
                  ) && (
                    <SelectItem value={editForm.programStudy}>{editForm.programStudy}</SelectItem>
                  )}
              </SelectContent>
            </Select>
          </div>
        )}
        {showAcademicYear && (
          <EditField
            label={t("academic_year")}
            dir="ltr"
            value={editForm.academicYear}
            onChange={(v) => setEditForm({ ...editForm, academicYear: v })}
          />
        )}
        {showArrivalDate && (
          <EditField
            label={t("arrival_date")}
            type="date"
            dir="ltr"
            value={editForm.arrivalDate}
            onChange={(v) => setEditForm({ ...editForm, arrivalDate: v })}
          />
        )}
      </div>
    </div>
  );
}
