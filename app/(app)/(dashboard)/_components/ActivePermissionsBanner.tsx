"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Navigation,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <CalendarCheck className="h-3.5 w-3.5 text-primary" />
              <span>{t("my_permissions")}</span>
            </div>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-8 gap-1 px-2 text-xs font-semibold text-primary hover:text-primary-hover"
            >
              <Link href="/permissions">
                <span>{t("view_all_permissions")}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
              </Link>
            </Button>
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

              let meta: {
                surface: string;
                iconWrap: string;
                icon: typeof Clock;
                badgeTone: StatusTone;
                badgeLabel: string;
              } = {
                surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
                iconWrap: "bg-amber-50 text-amber-600",
                icon: Clock,
                badgeTone: "warning",
                badgeLabel: t("permission_pending_msg"),
              };

              if (normStatus === "APPROVED") {
                meta = {
                  surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
                  iconWrap: "bg-blue-50 text-primary",
                  icon: CheckCircle2,
                  badgeTone: "info",
                  badgeLabel: t("permission_approved_msg"),
                };
              } else if (normStatus === "ACTIVE") {
                if (isOverdue) {
                  meta = {
                    surface: "border-rose-200 bg-rose-50/60",
                    iconWrap: "bg-rose-100 text-rose-600",
                    icon: AlertTriangle,
                    badgeTone: "destructive",
                    badgeLabel: t("overstay_badge"),
                  };
                } else {
                  meta = {
                    surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
                    iconWrap: "bg-emerald-50 text-emerald-600",
                    icon: Navigation,
                    badgeTone: "success",
                    badgeLabel: t("permission_active_msg"),
                  };
                }
              } else if (normStatus === "COMPLETED") {
                meta = {
                  surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
                  iconWrap: "bg-slate-100 text-slate-600",
                  icon: CheckCircle2,
                  badgeTone: "neutral",
                  badgeLabel: t("permission_completed_msg"),
                };
              } else if (normStatus === "CANCELLED") {
                meta = {
                  surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
                  iconWrap: "bg-slate-100 text-slate-500",
                  icon: XCircle,
                  badgeTone: "neutral",
                  badgeLabel: t("CANCELLED"),
                };
              } else if (normStatus === "REJECTED") {
                meta = {
                  surface: "border-rose-200 bg-rose-50/50",
                  iconWrap: "bg-rose-100 text-rose-600",
                  icon: XCircle,
                  badgeTone: "destructive",
                  badgeLabel: t("permission_rejected_msg"),
                };
              }

              const Icon = meta.icon;
              return (
                <div
                  key={p.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-3.5 sm:p-4 transition-colors ${meta.surface}`}
                  data-testid={`perm-banner-${p.id}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${meta.iconWrap}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-900">
                        <span>{t(p.permission_type)}</span>
                        {p.destination && (
                          <>
                            <span className="text-slate-400">·</span>
                            <span className="font-normal text-slate-600">{p.destination}</span>
                          </>
                        )}
                        <StatusBadge tone={meta.badgeTone} label={meta.badgeLabel} />
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 tabular-nums">
                        <span dir="ltr" className="inline-block">
                          {p.start_date}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-400 rtl-flip" />
                        <span dir="ltr" className="inline-block">
                          {p.end_date}
                        </span>
                      </div>

                      {isOverdue && (
                        <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-100/80 px-2.5 py-1.5 text-xs font-medium text-rose-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                          <span>{t("late_return_dashboard_desc")}</span>
                        </div>
                      )}

                      {p.admin_note && (
                        <div className="mt-1 text-[11px] italic text-slate-500 line-clamp-1">
                          &ldquo;{p.admin_note}&rdquo;
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    asChild
                    size="sm"
                    variant="pillSecondary"
                    className="shrink-0 self-end sm:self-center"
                  >
                    <Link href="/permissions">{t("view")}</Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
