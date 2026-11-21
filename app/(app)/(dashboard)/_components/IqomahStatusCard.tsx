"use client";

import { Card } from "@/components/ui/card";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function IqomahStatusCard({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  return (
    <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
      <Card className="p-4 sm:p-5 border-slate-200 shadow-sm">
        <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          {t("my_iqomah")}
        </div>
        <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
          {data.iqomah_days_left ?? "—"}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{t("days_left")}</div>
      </Card>

      <Card className="p-4 sm:p-5 border-slate-200 shadow-sm">
        <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          {t("complaints")}
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <div className="text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
            {data.complaints_open}
          </div>
          <div className="text-xs text-muted-foreground">/ {data.complaints_total}</div>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{t("open_requests")}</div>
      </Card>

      <Card className="p-4 sm:p-5 border-slate-200 shadow-sm">
        <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          {t("documents")}
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <div className="text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
            {data.documents_open}
          </div>
          <div className="text-xs text-muted-foreground">/ {data.documents_total}</div>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{t("open_requests")}</div>
      </Card>

      <Card className="p-4 sm:p-5 border-slate-200 shadow-sm">
        <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          {t("permissions")}
        </div>
        <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900">
          {data.permissions_total}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{t("all")}</div>
      </Card>
    </div>
  );
}
