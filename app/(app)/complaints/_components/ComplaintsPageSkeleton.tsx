"use client";

import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** ComplaintsPage while its data loads: matches the Complaints v2.1 Bento layout. */
export function ComplaintsPageSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="w-full space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="complaints-skeleton"
    >
      <div className="flex items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("complaints")}
        </h1>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <CardBlocks count={4} className="h-[6.5rem] rounded-card" />
        <CardBlock className="col-span-2 xl:col-span-4 h-[26rem] rounded-card" />
      </div>
    </div>
  );
}
