"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlocks } from "@/components/shared/PageSkeleton";

/** FormsPage while its data loads or auth resolves: page title + shimmering v2 card blocks. */
export function FormsPageSkeleton({
  maxWidth = "default",
}: {
  maxWidth?: "default" | "wide" | "narrow";
}) {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("forms")} actions={1} label={t("loading")} maxWidth={maxWidth}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CardBlocks count={6} className="h-44" />
      </div>
    </PageSkeleton>
  );
}
