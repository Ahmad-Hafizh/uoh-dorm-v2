"use client";

import { useI18n } from "@/context/I18nContext";
import { ButtonBlock, CardBlock } from "@/components/shared/PageSkeleton";

/** StudentsPage while its data loads: v2.1 full-width header + 4 KPI cards + workspace card. */
export function StudentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="w-full space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="page-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("students")}
        </h1>
        <div className="flex items-center gap-2">
          <ButtonBlock className="hidden sm:block w-9" />
          <ButtonBlock className="w-10 sm:w-28" />
          <ButtonBlock className="w-24 sm:w-32" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <CardBlock className="h-[112px]" />
        <CardBlock className="h-[112px]" />
        <CardBlock className="h-[112px]" />
        <CardBlock className="h-[112px]" />
      </div>

      <CardBlock className="h-[480px]" />
    </div>
  );
}
