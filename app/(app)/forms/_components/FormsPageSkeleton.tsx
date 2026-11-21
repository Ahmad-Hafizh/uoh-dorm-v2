"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks } from "@/components/shared/PageSkeleton";

/** FormsPage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function FormsPageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("forms")} actions={1} label={t("loading")}>
      <div className="grid gap-4 md:grid-cols-2">
        <CardBlocks count={4} className="h-36" />
      </div>
    </PageSkeleton>
  );
}
