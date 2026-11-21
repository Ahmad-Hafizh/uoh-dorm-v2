"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Lock } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function AcademicInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, editForm, setEditForm, canEditField, programs } = state;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary border-b border-slate-100 pb-1">
        {lang === "ar" ? "المعلومات الأكاديمية" : t("academic_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <EditField
          label={lang === "ar" ? "الرقم الجامعي" : t("university_id")}
          value={editForm.universityId}
          onChange={(v) => setEditForm({ ...editForm, universityId: v })}
          disabled={!canEditField("allowUniversityId")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={lang === "ar" ? "تاريخ الوصول" : t("arrival_date")}
          type="date"
          value={editForm.arrivalDate}
          onChange={(v) => setEditForm({ ...editForm, arrivalDate: v })}
          disabled={!canEditField("allowArrivalDate")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold">
              {lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
            </Label>
            {!canEditField("allowProgramStudy") && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded">
                <Lock className="h-3 w-3" />
                {lang === "ar" ? "مغلق" : t("locked_by_admin")}
              </span>
            )}
          </div>
          <Select
            value={editForm.programStudy}
            onValueChange={(v) => setEditForm({ ...editForm, programStudy: v })}
            disabled={!canEditField("allowProgramStudy")}
          >
            <SelectTrigger className="w-full text-xs bg-white" data-testid="profile-program-select">
              <SelectValue placeholder={t("select_program")}>
                {editForm.programStudy
                  ? (() => {
                      const found = programs.find(
                        (p) =>
                          p.id === editForm.programStudy ||
                          p.name_ar === editForm.programStudy ||
                          p.name_en === editForm.programStudy,
                      );
                      if (!found) return editForm.programStudy;
                      return lang === "ar" ? found.name_ar : found.name_en;
                    })()
                  : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {programs.map((p) => {
                const primary = lang === "ar" ? p.name_ar : p.name_en;
                const secondary = lang === "ar" ? p.name_en : p.name_ar;
                return (
                  <SelectItem key={p.id} value={p.name_ar}>
                    <span>{primary}</span>
                    {secondary && (
                      <span className="text-muted-foreground text-[11px] ms-1.5 opacity-70">
                        ({secondary})
                      </span>
                    )}
                  </SelectItem>
                );
              })}
              {editForm.programStudy &&
                !programs.some((p) => p.name_ar === editForm.programStudy) && (
                  <SelectItem value={editForm.programStudy}>{editForm.programStudy}</SelectItem>
                )}
            </SelectContent>
          </Select>
        </div>
        <EditField
          label={lang === "ar" ? "السنة الدراسية" : t("academic_year")}
          value={editForm.academicYear}
          onChange={(v) => setEditForm({ ...editForm, academicYear: v })}
          disabled={!canEditField("allowAcademicYear")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
      </div>
    </div>
  );
}
