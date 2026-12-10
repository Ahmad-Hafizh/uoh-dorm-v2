"use client";

import { useI18n } from "@/context/I18nContext";
import { ButtonBlock, CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";

/** FormsPage while its data loads or auth resolves: v2.1 minimal header + toolbar + card grid. */
export function FormsPageSkeleton(_props: {
  maxWidth?: "default" | "wide" | "narrow";
} = {}) {
  void _props;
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
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">{t("forms")}</h1>
        <ButtonBlock className="w-28 sm:w-36" />
      </div>
      <CardBlock className="h-14 rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CardBlocks count={6} className="h-52" />
      </div>
    </div>
  );
}
