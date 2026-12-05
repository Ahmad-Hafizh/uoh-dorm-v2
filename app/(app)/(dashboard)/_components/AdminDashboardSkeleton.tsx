"use client";

import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks, PageSkeleton } from "@/components/shared/PageSkeleton";

/** AdminDashboard while its data loads or is unavailable: matches the Dashboard v2 layout. */
export function AdminDashboardSkeleton() {
  const { t } = useI18n();
  return (
    <div data-testid="admin-dashboard-skeleton">
      <PageSkeleton title={t("dashboard")} actions={3} label={t("loading")}>
        {/* 4 KPI cards (mobile-first: Hero col-span-2 + 3 standard) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <CardBlock className="col-span-2 lg:col-span-1 h-[116px] rounded-card" />
          <CardBlocks count={3} className="h-[116px] rounded-card" />
        </div>

        {/* Activity Overview chart card */}
        <CardBlock className="h-[296px] rounded-card" />

        {/* Needs Your Action inbox card */}
        <CardBlock className="h-[310px] rounded-card" />
      </PageSkeleton>
    </div>
  );
}
