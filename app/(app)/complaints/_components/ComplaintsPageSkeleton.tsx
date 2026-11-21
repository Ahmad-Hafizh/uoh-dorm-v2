"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock } from "@/components/shared/PageSkeleton";

/** ComplaintsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function ComplaintsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("complaints")} actions={1} label={t("loading")}>
      <CardBlock className="h-[72px]" />
      <CardBlock className="h-[420px]" />
    </PageSkeleton>
  );
}
