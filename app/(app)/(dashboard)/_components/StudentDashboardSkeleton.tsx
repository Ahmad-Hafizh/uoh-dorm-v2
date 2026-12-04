"use client";

import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** StudentDashboard while its data loads: greeting + shimmering blocks matching the v2 layout. */
export function StudentDashboardSkeleton() {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <div
      className="mx-auto max-w-[1200px] space-y-5"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="student-dashboard-skeleton"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
            {t("hello")}, {(user || null)?.name?.split(" ")[0]}
          </h1>
          <Skeleton className="mt-1.5 h-3.5 w-48" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardBlocks count={4} className="h-[118px] rounded-[20px]" />
      </div>

      {/* Unified Student Hub Card */}
      <CardBlock className="h-[340px] rounded-[20px]" />
    </div>
  );
}
