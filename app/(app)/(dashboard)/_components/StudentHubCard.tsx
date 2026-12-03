"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ClipboardList, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";
import { ActivePermissionsBanner } from "./ActivePermissionsBanner";
import { DocumentUpdatesBanner } from "./DocumentUpdatesBanner";
import { AnnouncementItem } from "./AnnouncementItem";

type StudentHubTab = "active" | "announcements" | "forms";

export function StudentHubCard({
  state,
  data,
}: {
  state: StudentDashboardState;
  data: DashboardData;
}) {
  const {
    t,
    lang,
    visibleDocUpdates,
    handleAcknowledge,
    acknowledgingId,
  } = state;

  const activePermissions = useMemo(
    () => data.active_permissions ?? [],
    [data.active_permissions],
  );
  const announcements = useMemo(
    () => data.recent_announcements ?? [],
    [data.recent_announcements],
  );
  const pendingForms = useMemo(() => data.pending_forms ?? [], [data.pending_forms]);

  const hasOverstay = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    return activePermissions.some(
      (p) => (p.status || "").toUpperCase() === "ACTIVE" && (p.end_date || "").slice(0, 10) < todayStr,
    );
  }, [activePermissions]);

  const activeUpdatesCount = activePermissions.length + visibleDocUpdates.length;

  const [selectedTab, setSelectedTab] = useState<StudentHubTab>("active");
  const activeTab: StudentHubTab =
    selectedTab === "forms" && pendingForms.length === 0 ? "active" : selectedTab;

  const tabs: {
    key: StudentHubTab;
    label: string;
    count: number;
    urgent?: boolean;
    href: string;
  }[] = [
    {
      key: "active",
      label: t("tab_active_updates"),
      count: activeUpdatesCount,
      urgent: hasOverstay,
      href: "/documents",
    },
    {
      key: "announcements",
      label: t("announcements"),
      count: announcements.length,
      href: "/announcements",
    },
    ...(pendingForms.length > 0
      ? [
          {
            key: "forms" as const,
            label: t("tab_pending_forms"),
            count: pendingForms.length,
            href: "/forms",
          },
        ]
      : []),
  ];

  const activeTabMeta = tabs.find((tb) => tb.key === activeTab) ?? tabs[0];

  return (
    <section
      className="rounded-[20px] border border-[#EAEFF5] bg-white p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
      data-testid="student-hub-card"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            {t("student_hub_title")}
          </h2>

          <div
            role="tablist"
            aria-label={t("student_hub_title")}
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-slate-100 p-[3px]"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(tab.key)}
                  data-testid={`student-hub-tab-${tab.key}`}
                  className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs transition-all ${
                    isActive
                      ? "bg-white font-semibold text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                      : "font-normal text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums ${
                      tab.urgent
                        ? "bg-rose-50 text-rose-600"
                        : isActive
                          ? "bg-slate-100 text-slate-700"
                          : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Link
          href={activeTabMeta.href}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
        >
          <span>{t("dash_view_all")}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Tab Content */}
      <div className="mt-5">
        {activeTab === "active" && (
          <div className="space-y-5">
            {activeUpdatesCount === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-10 px-4 text-center">
                <div className="mb-2.5 grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-700">{t("no_active_updates")}</p>
                <p className="mt-1 text-xs text-slate-500">{t("dash_all_caught_up")}</p>
              </div>
            ) : (
              <>
                <ActivePermissionsBanner state={state} data={data} />
                <DocumentUpdatesBanner state={state} data={data} />
              </>
            )}
          </div>
        )}

        {activeTab === "announcements" && (
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-10 text-center">
                <p className="text-sm text-slate-500">{t("no_data")}</p>
              </div>
            ) : (
              announcements.map((a) => (
                <AnnouncementItem
                  key={a.id}
                  a={a}
                  onAcknowledge={handleAcknowledge}
                  isAcknowledging={acknowledgingId === a.id}
                />
              ))
            )}
          </div>
        )}

        {activeTab === "forms" && (
          <div className="space-y-3" data-testid="student-pending-forms-list">
            {pendingForms.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 py-10 text-center">
                <p className="text-sm text-slate-500">{t("no_pending_forms")}</p>
              </div>
            ) : (
              pendingForms.map((form) => (
                <div
                  key={form.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 transition-colors hover:border-primary/30 hover:bg-white"
                  data-testid={`pending-form-${form.id}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-[#2563EB]">
                      <ClipboardList className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">
                          {form.title}
                        </h3>
                        {form.use_location && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                            <MapPin className="h-2.5 w-2.5" />
                            <span>GPS</span>
                          </span>
                        )}
                      </div>
                      {form.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {form.description}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          {form.question_count} {t("form_questions")}
                        </span>
                        {form.closes_at && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>{new Date(form.closes_at).toLocaleDateString()}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Link href={`/f/${form.id}`} className="shrink-0 self-end sm:self-center">
                    <Button size="sm" className="h-8 rounded-full px-4 text-xs font-semibold gap-1">
                      <span>{t("fill_out_form")}</span>
                      <span>{lang === "ar" ? "←" : "→"}</span>
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
