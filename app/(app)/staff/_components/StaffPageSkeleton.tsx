"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock } from "@/components/shared/PageSkeleton";

/** StaffPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function StaffPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("staff_management")} actions={1} label={t("loading")}>
      <CardBlock className="h-[360px]" />
    </PageSkeleton>
  );
}
