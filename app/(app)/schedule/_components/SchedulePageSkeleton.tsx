"use client";

import { Skeleton } from "@/components/ui/skeleton";

export function SchedulePageSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="schedule-page-skeleton">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48 rounded-lg" />
          <Skeleton className="h-4 w-64 rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3"
          >
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-8 w-20 rounded" />
            <Skeleton className="h-3 w-32 rounded" />
          </div>
        ))}
      </div>

      <div className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40 rounded" />
          <Skeleton className="h-6 w-12 rounded-full" />
        </div>
        <Skeleton className="h-[420px] w-full rounded-2xl" />
      </div>
    </div>
  );
}
