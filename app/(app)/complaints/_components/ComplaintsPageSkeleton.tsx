"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock, FieldBlock } from "@/components/shared/PageSkeleton";

/** ComplaintsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function ComplaintsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("complaints")} actions={1} label={t("loading")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <FieldBlock className="rounded-full sm:flex-1" />
        <FieldBlock className="rounded-full sm:w-[165px]" />
        <FieldBlock className="rounded-full sm:w-[165px]" />
        <FieldBlock className="rounded-full sm:w-[165px]" />
      </div>
      <CardBlock className="h-[420px]" />
    </PageSkeleton>
  );
}
