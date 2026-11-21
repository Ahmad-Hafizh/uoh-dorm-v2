"use client";

import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** AdminDashboard while its data loads or is unavailable: title + shimmering blocks in the real layout. */
export function AdminDashboardSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className="space-y-6"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="admin-dashboard-skeleton"
    >
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("dashboard")}</h1>
        <Skeleton className="mt-2 h-4 w-48" />
      </div>
      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <CardBlocks count={5} className="h-[108px]" />
      </div>
      {/* Nationality chart + complaint overview */}
      <div className="grid gap-6 lg:grid-cols-3">
        <CardBlock className="h-[392px] lg:col-span-2" />
        <CardBlock className="h-[392px]" />
      </div>
      {/* Iqomah expiring + recent permissions */}
      <CardBlock className="h-64" />
      <CardBlock className="h-64" />
    </div>
  );
}
