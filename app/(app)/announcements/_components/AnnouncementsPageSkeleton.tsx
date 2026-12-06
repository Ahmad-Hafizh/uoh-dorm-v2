"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks, FieldBlock } from "@/components/shared/PageSkeleton";

/** AnnouncementsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function AnnouncementsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("announcements")} actions={1} label={t("loading")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <FieldBlock className="rounded-full sm:flex-1" />
        <FieldBlock className="rounded-full sm:w-[200px]" />
        <FieldBlock className="rounded-full sm:w-72" />
      </div>
      <div className="grid gap-4">
        <CardBlocks count={3} className="h-40" />
      </div>
    </PageSkeleton>
  );
}
