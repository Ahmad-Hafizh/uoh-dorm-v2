"use client";

import { StudentsPageState } from "../_lib/useStudentsPage";
import { SortHeader } from "./SortHeader";

export function StudentsTableHead({ state }: { state: StudentsPageState }) {
  const { lang, t, sortField, sortOrder, toggleSort } = state;
  return (
    <thead className="bg-slate-50 text-slate-600">
      <tr>
        <SortHeader
          label={lang === "ar" ? "الطالب" : t("student")}
          field="name"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={t("nationality")}
          field="nationality"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={lang === "ar" ? "الحالة الأكاديمية" : t("academic_status")}
          field="academicStatus"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={lang === "ar" ? "حالة السكن" : t("residence_status")}
          field="residenceStatus"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
          field="program"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={lang === "ar" ? "رقم الهوية" : "Identity No."}
          field="residency_expiry"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <th className="text-start px-4 py-3 font-medium">{t("attachments")}</th>
        <th className="text-start px-4 py-3 font-medium">{t("actions")}</th>
      </tr>
    </thead>
  );
}
