"use client";

import {
  AlertTriangle,
  CalendarCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Navigation,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function ActivePermissionsBanner({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const { t } = state;
  return (
    <>
      {data.active_permissions && data.active_permissions.length > 0 && (
        <div className="space-y-2.5" data-testid="active-permissions-banner">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <CalendarCheck className="h-3.5 w-3.5 text-primary" />
              <span>{t("my_permissions")}</span>
            </div>
            <Link href="/permissions">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-primary hover:text-primary/80 px-2"
              >
                {t("view_all_permissions")} →
              </Button>
            </Link>
          </div>

          <div className="grid gap-2.5">
            {data.active_permissions.slice(0, 3).map((p) => {
              const normStatus = (p.status || "").toUpperCase();
              const todayStr = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Riyadh",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
              }).format(new Date());
              const isOverdue =
                normStatus === "ACTIVE" && (p.end_date || "").slice(0, 10) < todayStr;
              let tone = {
                bg: "bg-amber-50",
                border: "border-amber-200",
                text: "text-amber-900",
                sub: "text-amber-800",
                icon: Clock,
                iconColor: "text-amber-600",
                msg: t("permission_pending_msg"),
              };

              if (normStatus === "APPROVED") {
                tone = {
                  bg: "bg-blue-50",
                  border: "border-blue-200",
                  text: "text-blue-900",
                  sub: "text-blue-800",
                  icon: CheckCircle2,
                  iconColor: "text-blue-600",
                  msg: t("permission_approved_msg"),
                };
              } else if (normStatus === "ACTIVE") {
                if (isOverdue) {
                  tone = {
                    bg: "bg-rose-50",
                    border: "border-rose-300",
                    text: "text-rose-900",
                    sub: "text-rose-800",
                    icon: AlertTriangle,
                    iconColor: "text-rose-600",
                    msg: t("overstay_badge"),
                  };
                } else {
                  tone = {
                    bg: "bg-emerald-50",
                    border: "border-emerald-200",
                    text: "text-emerald-900",
                    sub: "text-emerald-800",
                    icon: Navigation,
                    iconColor: "text-emerald-600",
                    msg: t("permission_active_msg"),
                  };
                }
              } else if (normStatus === "COMPLETED") {
                tone = {
                  bg: "bg-slate-50",
                  border: "border-slate-200",
                  text: "text-slate-900",
                  sub: "text-slate-700",
                  icon: CheckCircle2,
                  iconColor: "text-slate-600",
                  msg: t("permission_completed_msg"),
                };
              } else if (normStatus === "CANCELLED") {
                tone = {
                  bg: "bg-slate-50",
                  border: "border-slate-200",
                  text: "text-slate-700",
                  sub: "text-slate-600",
                  icon: XCircle,
                  iconColor: "text-slate-400",
                  msg: t("CANCELLED"),
                };
              } else if (normStatus === "REJECTED") {
                tone = {
                  bg: "bg-red-50",
                  border: "border-red-200",
                  text: "text-red-900",
                  sub: "text-red-800",
                  icon: XCircle,
                  iconColor: "text-red-600",
                  msg: t("permission_rejected_msg"),
                };
              }

              const Icon = tone.icon;
              return (
                <div
                  key={p.id}
                  className={`flex items-start justify-between gap-3 rounded-lg border ${tone.border} ${tone.bg} p-3 sm:p-3.5 shadow-sm`}
                  data-testid={`perm-banner-${p.id}`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 ${tone.iconColor} shrink-0 mt-0.5`} />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div
                        className={`text-xs font-semibold ${tone.text} flex items-center gap-1.5 flex-wrap`}
                      >
                        <span>{t(p.permission_type)}</span>
                        <span className="opacity-60">·</span>
                        <span className="font-normal">{p.destination}</span>
                        <span
                          className={`text-[9px] rounded-full bg-white/70 px-2 py-0.5 uppercase tracking-wide ${tone.text}`}
                        >
                          {tone.msg}
                        </span>
                      </div>
                      <div className={`text-[11px] ${tone.sub} tabular-nums`}>
                        {p.start_date} → {p.end_date}
                      </div>
                      {isOverdue && (
                        <div className="mt-1.5 text-xs font-medium text-rose-700 bg-rose-100/90 rounded px-2 py-1 flex items-center gap-1.5 border border-rose-200">
                          <AlertTriangle className="h-3 w-3 shrink-0 text-rose-600" />
                          <span>{t("late_return_dashboard_desc")}</span>
                        </div>
                      )}
                      {p.admin_note && (
                        <div className={`text-[11px] ${tone.sub} mt-1 italic line-clamp-1`}>
                          &ldquo;{p.admin_note}&rdquo;
                        </div>
                      )}
                    </div>
                  </div>

                  <Link href="/permissions" className="shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      className={`${tone.text} hover:bg-white/60 h-7 text-xs px-2`}
                    >
                      {t("view")}
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
