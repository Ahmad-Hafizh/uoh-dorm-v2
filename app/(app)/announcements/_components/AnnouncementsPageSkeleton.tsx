"use client";

import { useI18n } from "@/context/I18nContext";
import { ButtonBlock, CardBlock } from "@/components/shared/PageSkeleton";

/** AnnouncementsPage while its data loads: v2.1 minimal header + unified workspace card. */
export function AnnouncementsPageSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="w-full space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="page-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("announcements")}
        </h1>
        <ButtonBlock className="w-28 sm:w-40" />
      </div>
      <CardBlock className="h-[540px]" />
    </div>
  );
}
