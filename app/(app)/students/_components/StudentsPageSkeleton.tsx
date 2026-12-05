"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock, FieldBlock } from "@/components/shared/PageSkeleton";

/** StudentsPage while its data loads: page title + shimmering blocks matching the v2 wide layout. */
export function StudentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("students")} actions={3} maxWidth="wide" label={t("loading")}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center min-w-0 flex-1">
          <FieldBlock className="w-full sm:w-80 rounded-full" />
          <FieldBlock className="w-full sm:flex-1 sm:max-w-md rounded-full" />
        </div>
        <FieldBlock className="w-full sm:w-[180px] rounded-full shrink-0" />
      </div>
      <CardBlock className="h-[480px]" />
    </PageSkeleton>
  );
}
