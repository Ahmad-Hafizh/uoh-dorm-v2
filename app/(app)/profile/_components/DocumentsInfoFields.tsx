"use client";

import { ProfilePageState } from "../_lib/useProfilePage";
import { EditField } from "./EditField";

export function DocumentsInfoFields({ state }: { state: ProfilePageState }) {
  const { lang, t, editForm, setEditForm, canEditField, residencyType } = state;
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary border-b border-slate-100 pb-1">
        {lang === "ar" ? "بيانات الجواز والإقامة" : t("documents_info")}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <EditField
          label={lang === "ar" ? "رقم الجواز" : t("passport")}
          value={editForm.passportNumber}
          onChange={(v) => setEditForm({ ...editForm, passportNumber: v })}
          disabled={!canEditField("allowPassportInfo")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={lang === "ar" ? "انتهاء الجواز" : t("passport_expiry")}
          type="date"
          value={editForm.passportExpiry}
          onChange={(v) => setEditForm({ ...editForm, passportExpiry: v })}
          disabled={!canEditField("allowPassportInfo")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={
            residencyType === "STUDENT_VISA"
              ? lang === "ar"
                ? "رقم فيزا الطالب"
                : "Nomor Visa Pelajar"
              : lang === "ar"
                ? "رقم الإقامة"
                : "Nomor Iqomah"
          }
          value={editForm.iqamahNumber}
          onChange={(v) => setEditForm({ ...editForm, iqamahNumber: v })}
          disabled={!canEditField("allowIqamahInfo")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
        <EditField
          label={
            residencyType === "STUDENT_VISA"
              ? lang === "ar"
                ? "انتهاء فيزا الطالب"
                : "Visa Expiry"
              : lang === "ar"
                ? "انتهاء الإقامة"
                : t("iqomah_expiry")
          }
          type="date"
          value={editForm.iqamahExpiry}
          onChange={(v) => setEditForm({ ...editForm, iqamahExpiry: v })}
          disabled={!canEditField("allowIqamahInfo")}
          lockedLabel={lang === "ar" ? "مغلق" : t("locked_by_admin")}
        />
      </div>
    </div>
  );
}
