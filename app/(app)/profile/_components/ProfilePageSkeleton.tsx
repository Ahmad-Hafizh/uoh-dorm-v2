"use client";

import { useI18n } from "@/context/I18nContext";
import { PageSkeleton, CardBlock } from "@/components/shared/PageSkeleton";

/** ProfilePage while its data loads or is unavailable: page title + shimmering blocks in the real layout. */
export function ProfilePageSkeleton() {
  const { t } = useI18n();
  return (
    <PageSkeleton title={t("profile")} actions={1} label={t("loading")} className="max-w-3xl">
      <CardBlock className="h-28" />
      <CardBlock className="h-80" />
      <CardBlock className="h-56" />
    </PageSkeleton>
  );
}
