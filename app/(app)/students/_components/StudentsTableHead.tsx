"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { SortHeader } from "./SortHeader";

export function StudentsTableHead({ state }: { state: StudentsPageState }) {
  const {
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
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        {isAdminOrStaff && (
          <TableHead className="w-10 px-3 text-center">
            <Checkbox
              checked={
                allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false
              }
              onCheckedChange={toggleSelectAllVisible}
              aria-label={t("select_all_students")}
              data-testid="select-all-students-checkbox"
            />
          </TableHead>
        )}
        <SortHeader
          label={t("students_col_student_id")}
          field="universityId"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={t("student")}
          field="name"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={t("students_col_identity_no")}
          field="residency_expiry"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <TableHead>{t("nationality")}</TableHead>
        <SortHeader
          label={t("academic_status")}
          field="academicStatus"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <SortHeader
          label={t("residence_status")}
          field="residenceStatus"
          current={sortField}
          order={sortOrder}
          onSort={toggleSort}
        />
        <TableHead>{t("program")}</TableHead>
        <TableHead className="text-end">{t("actions")}</TableHead>
      </TableRow>
    </TableHeader>
  );
}
