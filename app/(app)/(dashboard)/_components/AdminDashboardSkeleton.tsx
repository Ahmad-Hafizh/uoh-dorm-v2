"use client";

import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** AdminDashboard while its data loads or is unavailable: matches the Dashboard v2.1 layout. */
export function AdminDashboardSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="w-full space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="admin-dashboard-skeleton"
    >
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("dashboard")}</h1>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CardBlocks count={4} className="h-[126px] rounded-[20px]" />
      </div>

      {/* Activity Overview + Task Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px]">
        <CardBlock className="h-[310px] rounded-[20px]" />
        <CardBlock className="h-[310px] rounded-[20px]" />
      </div>

      {/* Needs Your Action inbox card */}
      <CardBlock className="h-[320px] rounded-[20px]" />
    </div>
  );
}
