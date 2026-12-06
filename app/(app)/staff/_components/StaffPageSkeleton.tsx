"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock } from "@/components/shared/PageSkeleton";

/** StaffPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function StaffPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("staff_management")} actions={1} label={t("loading")} maxWidth="default">
      <CardBlock className="hidden md:block h-[360px]" />
      <div className="space-y-3 md:hidden">
        <CardBlock className="h-32" />
        <CardBlock className="h-32" />
        <CardBlock className="h-32" />
      </div>
    </PageSkeleton>
  );
}
