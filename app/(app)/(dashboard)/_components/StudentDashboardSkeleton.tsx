"use client";

import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { CardBlock, CardBlocks } from "@/components/shared/PageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

/** StudentDashboard while its data loads or is unavailable: greeting + shimmering blocks in the real layout. */
export function StudentDashboardSkeleton() {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <div
      className="space-y-6"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
      data-testid="student-dashboard-skeleton"
    >
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t("hello")}, {(user || null)?.name?.split(" ")[0]}
        </h1>
        <Skeleton className="mt-2 h-4 w-48" />
      </div>
      {/* Stat cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <CardBlocks count={4} className="h-[110px]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Document updates, active permissions */}
        <div className="space-y-6">
          <CardBlock className="h-52" />
          <CardBlock className="h-40" />
        </div>
        {/* Recent announcements, profile summary */}
        <div className="space-y-6">
          <CardBlock className="h-72" />
          <CardBlock className="h-80" />
        </div>
      </div>
    </div>
  );
}
