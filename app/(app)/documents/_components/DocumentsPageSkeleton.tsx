"use client";

import { useI18n } from "@/context/I18nContext";
import { Skeleton } from "@/components/ui/skeleton";

/** DocumentsPage v2.1 loading skeleton: full-width header, 4 KPI cards, tabs, and workspace card. */
export function DocumentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <div className="w-full space-y-5" aria-busy="true" aria-label={t("loading")}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("documents")}
        </h1>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-card" />
        ))}
      </div>

      <Skeleton className="h-10 w-80 max-w-full rounded-full" />

      <Skeleton className="h-[28rem] w-full rounded-card" />
    </div>
  );
}
