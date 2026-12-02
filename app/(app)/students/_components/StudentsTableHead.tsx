"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { SortHeader } from "./SortHeader";

export function StudentsTableHead({ state }: { state: StudentsPageState }) {
  const {
    lang,
    t,
    sortField,
    sortOrder,
    toggleSort,
    isAdminOrStaff,
    allVisibleSelected,
    someVisibleSelected,
    toggleSelectAllVisible,
  } = state;
  return (
    <thead className="bg-slate-50/80 text-slate-600 text-xs">
      <tr>
        {isAdminOrStaff && (
          <th className="w-10 px-3 py-3 text-center">
            <Checkbox
              checked={
                allVisibleSelected
                  ? true
                  : someVisibleSelected
                    ? "indeterminate"
                    : false
              }
              onCheckedChange={toggleSelectAllVisible}
              aria-label={t("select_all_students")}
              data-testid="select-all-students-checkbox"
            />
          </th>
        )}
        <SortHeader
          label={lang === "ar" ? "الرقم الجامعي" : "Student Id"}
          field="universityId"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={lang === "ar" ? "الطالب" : t("student")}
          field="name"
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
        <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
          {t("nationality")}
        </th>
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
        <th className="text-start px-4 py-3 font-medium whitespace-nowrap">
          {lang === "ar" ? "البرنامج" : t("program")}
        </th>
        <th className="text-end px-4 py-3 font-medium whitespace-nowrap">
          {t("actions")}
        </th>
      </tr>
    </thead>
  );
}
