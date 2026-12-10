"use client";

import { useI18n } from "@/context/I18nContext";
import { ButtonBlock, CardBlock, FieldBlock } from "@/components/shared/PageSkeleton";

/** StaffPage while its data loads: v2.1 minimal header + unified workspace / mobile cards. */
export function StaffPageSkeleton() {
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
          {t("staff_page_title")}
        </h1>
        <ButtonBlock className="w-24 sm:w-32" />
      </div>

      {/* Desktop workspace card */}
      <CardBlock className="hidden md:block h-[420px]" />

      {/* Mobile search + stacked cards */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center gap-2">
          <FieldBlock className="flex-1 rounded-full" />
          <ButtonBlock className="w-24 shrink-0" />
        </div>
        <CardBlock className="h-36" />
        <CardBlock className="h-36" />
        <CardBlock className="h-36" />
      </div>
    </div>
  );
}
