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
import { COUNTRIES, getCountryLabel } from "@/constants/countries";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function PersonalInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, editForm, setEditForm, canEditField } = state;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary border-b border-slate-100 pb-1">
        {lang === "ar" ? "المعلومات الشخصية" : t("personal_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <EditField
          label={lang === "ar" ? "الاسم بالعربي" : t("arabic_name")}
          value={editForm.arabicName}
          onChange={(v) => setEditForm({ ...editForm, arabicName: v })}
          disabled={!canEditField("allowArabicName")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={lang === "ar" ? "الاسم بالإنجليزية" : t("english_name")}
          value={editForm.englishName}
          onChange={(v) => setEditForm({ ...editForm, englishName: v })}
          disabled={!canEditField("allowEnglishName")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={lang === "ar" ? "رقم الهاتف" : t("phone")}
          value={editForm.phone}
          onChange={(v) => setEditForm({ ...editForm, phone: v })}
          disabled={!canEditField("allowPhone")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs">{t("nationality")}</Label>
            {!canEditField("allowNationality") && (
              <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded flex items-center gap-1 font-normal">
                <Lock className="h-2.5 w-2.5" />
                {lang === "ar" ? "مغلق" : t("locked_by_admin")}
              </span>
            )}
          </div>
          <Select
            disabled={!canEditField("allowNationality")}
            value={editForm.nationality || ""}
            onValueChange={(v) => setEditForm({ ...editForm, nationality: v })}
          >
            <SelectTrigger
              className={!canEditField("allowNationality") ? "bg-slate-50 opacity-75" : ""}
            >
              <SelectValue placeholder="—">
                {editForm.nationality ? getCountryLabel(editForm.nationality, lang) : null}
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
        </div>
      </div>
    </div>
  );
}
