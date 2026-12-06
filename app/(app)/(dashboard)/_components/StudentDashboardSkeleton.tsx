"use client";

import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { CardBlock, CardBlocks, PageSkeleton } from "@/components/shared/PageSkeleton";

/** StudentDashboard while its data loads: greeting + shimmering blocks matching the v2 layout. */
export function StudentDashboardSkeleton() {
  const { t } = useI18n();
  const { user } = useAuth();
  const firstName = (user || null)?.name?.split(" ")[0];
  const greeting = firstName ? `${t("hello")}, ${firstName}` : t("hello");

  return (
    <div data-testid="student-dashboard-skeleton">
      <PageSkeleton title={greeting} actions={3} label={t("loading")}>
        {/* 4 KPI cards (mobile-first: Hero col-span-2 + 3 standard) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <CardBlock className="col-span-2 lg:col-span-1 h-[118px] rounded-card" />
          <CardBlocks count={3} className="h-[118px] rounded-card" />
        </div>

        {/* Unified Student Hub Card */}
        <CardBlock className="h-[340px] rounded-card" />
      </PageSkeleton>
    </div>
  );
}
