"use client";

import { useI18n } from "@/context/I18nContext";
import { ButtonBlock, CardBlock } from "@/components/shared/PageSkeleton";

/** ProfilePage while its data loads: v2.1 minimal header + hero identity & section cards. */
export function ProfilePageSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="mx-auto max-w-[840px] space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="page-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("profile")}
        </h1>
        <ButtonBlock className="w-24 sm:w-32" />
      </div>
      <CardBlock className="h-40" />
      <CardBlock className="h-56" />
      <CardBlock className="h-64" />
    </div>
  );
}
