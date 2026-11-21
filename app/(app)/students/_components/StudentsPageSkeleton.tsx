"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock, FieldBlock } from "@/components/shared/PageSkeleton";

/** StudentsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function StudentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("students")} actions={2} label={t("loading")}>
      <div className="flex flex-wrap gap-3">
        <FieldBlock className="w-96" />
        <FieldBlock className="flex-1 min-w-56" />
        <FieldBlock className="w-40" />
      </div>
      <CardBlock className="h-[480px]" />
    </PageSkeleton>
  );
}
