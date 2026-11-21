"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks, FieldBlock } from "@/components/shared/PageSkeleton";

/** DocumentsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function DocumentsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("documents")} actions={1} label={t("loading")}>
      <div className="flex flex-wrap gap-3">
        <FieldBlock className="flex-1 min-w-56" />
        <FieldBlock className="w-44" />
        <FieldBlock className="w-44" />
      </div>
      <div className="grid gap-4">
        <CardBlocks count={3} className="h-28" />
      </div>
    </PageSkeleton>
  );
}
