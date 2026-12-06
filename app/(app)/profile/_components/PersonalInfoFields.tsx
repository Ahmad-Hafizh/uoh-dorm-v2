"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COUNTRIES, getCountryLabel } from "@/constants/countries";
import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function PersonalInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, editForm, setEditForm, canEditField } = state;

  const showArabic = canEditField("allowArabicName");
  const showEnglish = canEditField("allowEnglishName");
  const showPhone = canEditField("allowPhone");
  const showNationality = canEditField("allowNationality");

  if (!showArabic && !showEnglish && !showPhone && !showNationality) return null;

  return (
    <div className="space-y-3">
      <h4 className="border-b border-slate-100 pb-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
        {t("personal_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {showArabic && (
          <EditField
            label={t("arabic_name")}
            value={editForm.arabicName}
            onChange={(v) => setEditForm({ ...editForm, arabicName: v })}
          />
        )}
        {showEnglish && (
          <EditField
            label={t("english_name")}
            dir="ltr"
            value={editForm.englishName}
            onChange={(v) => setEditForm({ ...editForm, englishName: v })}
          />
        )}
        {showPhone && (
          <EditField
            label={t("phone")}
            type="tel"
            dir="ltr"
            value={editForm.phone}
            onChange={(v) => setEditForm({ ...editForm, phone: v })}
          />
        )}
        {showNationality && (
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">{t("nationality")}</Label>
            <Select
              value={editForm.nationality || ""}
              onValueChange={(v) => setEditForm({ ...editForm, nationality: v })}
            >
              <SelectTrigger>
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
        )}
      </div>
    </div>
  );
}
