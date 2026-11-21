"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

export function RecentPermissionsCard({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  return (
    <Card className="p-6 border-slate-200" data-testid="recent-permissions-card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold text-slate-900">
            {t("recent_permission_requests")}
          </h3>
          {data.permissions_pending > 0 && (
            <Badge className="bg-red-100 text-red-800 hover:bg-red-100 tabular-nums">
              {data.permissions_pending}
            </Badge>
          )}
        </div>
        <Link href="/permissions">
          <Button variant="outline" size="sm" data-testid="dash-review-perm-btn">
            {t("review")}
          </Button>
        </Link>
      </div>
      {!data.recent_permissions_pending || data.recent_permissions_pending.length === 0 ? (
        <div className="py-6 text-center text-sm text-muted-foreground">{t("no_data")}</div>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-start px-4 py-2.5 font-medium">{t("student")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("permission_type")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("destination")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("start_date")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("created_at")}</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_permissions_pending.map((p) => (
                <tr
                  key={p.id}
                  className="border-t border-slate-100"
                  data-testid={`dash-perm-${p.id}`}
                >
                  <td className="px-4 py-2.5 font-medium">{p.user_name}</td>
                  <td className="px-4 py-2.5">{t(p.permission_type)}</td>
                  <td className="px-4 py-2.5">{p.destination}</td>
                  <td className="px-4 py-2.5 tabular-nums">{p.start_date}</td>
                  <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                    {new Date(p.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
