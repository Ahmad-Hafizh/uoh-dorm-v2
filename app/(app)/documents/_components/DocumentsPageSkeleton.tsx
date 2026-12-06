"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks, FieldBlock } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** DocumentsPage while its data loads: real page title + v2 shimmering placeholders. */
export function DocumentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("documents")} actions={2} label={t("loading")}>
      <Skeleton className="h-10 sm:h-9 w-72 max-w-full rounded-full" />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <FieldBlock className="w-full sm:w-64 sm:flex-1 rounded-full" />
        <FieldBlock className="w-full sm:w-[170px] rounded-full" />
        <FieldBlock className="w-full sm:w-[170px] rounded-full" />
      </div>
      <div className="grid gap-4">
        <CardBlocks count={3} className="h-28" />
      </div>
    </PageSkeleton>
  );
}
