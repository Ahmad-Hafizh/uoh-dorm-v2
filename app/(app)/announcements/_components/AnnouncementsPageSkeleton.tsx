"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks, FieldBlock } from "@/components/shared/PageSkeleton";

/** AnnouncementsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function AnnouncementsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("announcements")} actions={1} label={t("loading")}>
      <div className="flex flex-wrap gap-3">
        <FieldBlock className="flex-1 min-w-56" />
        <FieldBlock className="w-44" />
        <FieldBlock className="w-80" />
      </div>
      <div className="grid gap-4">
        <CardBlocks count={3} className="h-40" />
      </div>
    </PageSkeleton>
  );
}
