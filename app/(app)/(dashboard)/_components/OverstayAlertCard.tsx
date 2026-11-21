"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

export function OverstayAlertCard({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  return (
    <>
      {data.overstay_permissions && data.overstay_permissions.length > 0 && (
        <Card className="p-6 border-rose-200 bg-rose-50/40" data-testid="overstay-alert-card">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-rose-100 text-rose-600">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-rose-950 flex items-center gap-2">
                  {t("overstay_alert")}
                  <Badge className="bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200 tabular-nums">
                    {data.overstay_permissions.length}
                  </Badge>
                </h3>
                <p className="text-xs text-rose-800/80 mt-0.5">{t("overstay_desc")}</p>
              </div>
            </div>
            <Link href="/permissions">
              <Button
                variant="outline"
                size="sm"
                className="border-rose-300 text-rose-900 hover:bg-rose-100"
              >
                {t("review")}
              </Button>
            </Link>
          </div>

          <div className="overflow-hidden rounded-md border border-rose-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-rose-100/70 text-rose-950">
                <tr>
                  <th className="text-start px-4 py-2.5 font-medium">{t("student")}</th>
                  <th className="text-start px-4 py-2.5 font-medium">{t("permission_type")}</th>
                  <th className="text-start px-4 py-2.5 font-medium">{t("destination")}</th>
                  <th className="text-start px-4 py-2.5 font-medium">{t("end_date")}</th>
                  <th className="text-start px-4 py-2.5 font-medium">{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {data.overstay_permissions.map((op) => (
                  <tr
                    key={op.id}
                    className="border-t border-rose-100 hover:bg-rose-50/50"
                    data-testid={`overstay-row-${op.id}`}
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {op.user_name}
                      {op.room_number && (
                        <span className="text-xs text-slate-500 ms-1.5 font-normal">
                          ({t("room")} {op.room_number})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {t(op.permission_type) || op.permission_type}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{op.destination}</td>
                    <td className="px-4 py-2.5 tabular-nums text-rose-700 font-mono font-medium">
                      {op.end_date}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge className="bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-100 text-xs">
                        {t("overstay_badge")} (+{op.days_overdue}{" "}
                        {t("days_left")?.replace("left", "").trim() || "d"})
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
