"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarClock } from "lucide-react";
import { getCountryLabel } from "@/constants/countries";
import { DashboardData } from "../_lib/adminDashboard";
import { AdminDashboardState } from "../_lib/useAdminDashboard";

export function IqomahExpiringCard({
  state,
  data,
}: {
  state: AdminDashboardState;
  data: DashboardData;
}) {
  const { t, lang } = state;
  return (
    <Card className="p-6 border-slate-200">
      <div className="flex items-center gap-2 mb-4">
        <CalendarClock className="h-5 w-5 text-amber-600" />
        <h3 className="text-lg font-semibold text-slate-900">{t("iqomah_expiring")}</h3>
      </div>
      {data.iqomah_expiring.length === 0 ? (
        <div className="py-6 text-center text-sm text-muted-foreground">{t("no_data")}</div>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-start px-4 py-2.5 font-medium">{t("full_name")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("nationality")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("iqomah_number")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("iqomah_expiry")}</th>
                <th className="text-start px-4 py-2.5 font-medium">{t("days_left")}</th>
              </tr>
            </thead>
            <tbody>
              {data.iqomah_expiring.map((s) => (
                <tr
                  key={s.id}
                  className="border-t border-slate-100"
                  data-testid={`expiring-row-${s.id}`}
                >
                  <td className="px-4 py-2.5 font-medium">{s.full_name}</td>
                  <td className="px-4 py-2.5">{getCountryLabel(s.nationality, lang)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{s.iqomah_number}</td>
                  <td className="px-4 py-2.5 tabular-nums">{s.iqomah_expiry}</td>
                  <td className="px-4 py-2.5">
                    <Badge
                      className={
                        s.days_left < 0
                          ? "bg-red-100 text-red-800 hover:bg-red-100"
                          : s.days_left <= 14
                            ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-100"
                      }
                    >
                      {s.days_left} {t("days_left")}
                    </Badge>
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
