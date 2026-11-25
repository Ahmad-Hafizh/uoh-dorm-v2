"use client";

import { StudentsPageState } from "../_lib/useStudentsPage";

export function StudentsHeader({ state }: { state: StudentsPageState }) {
  const { t } = state;
  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        {t("students")}
      </h1>
    </div>
  );
}
