"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks, FieldBlock } from "@/components/shared/PageSkeleton";

/** PermissionsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function PermissionsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("permissions")} actions={1} label={t("loading")}>
      <FieldBlock className="w-full sm:w-80" />
      <div className="grid gap-4">
        <CardBlocks count={3} className="h-36" />
      </div>
    </PageSkeleton>
  );
}
