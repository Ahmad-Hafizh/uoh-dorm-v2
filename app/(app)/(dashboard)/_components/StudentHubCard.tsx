"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Megaphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/EmptyState";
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
  const { t, visibleDocUpdates, handleAcknowledge, acknowledgingId } = state;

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
      className="rounded-card border border-border-subtle bg-white p-4 sm:p-6 shadow-card"
      data-testid="student-hub-card"
    >
      <Tabs value={activeTab} onValueChange={(value) => setSelectedTab(value as StudentHubTab)}>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0 max-w-full">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              {t("student_hub_title")}
            </h2>

            <TabsList variant="pill" aria-label={t("student_hub_title")}>
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <TabsTrigger
                    key={tab.key}
                    value={tab.key}
                    data-testid={`student-hub-tab-${tab.key}`}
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
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <Link
            href={activeTabMeta.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>{t("dash_view_all")}</span>
            <ArrowUpRight className="h-3.5 w-3.5 rtl-flip" />
          </Link>
        </div>

        {/* Tab Content */}
        <TabsContent value="active" className="mt-5">
          <div className="space-y-5">
            {activeUpdatesCount === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                title={t("no_active_updates")}
                description={t("dash_all_caught_up")}
              />
            ) : (
              <>
                <ActivePermissionsBanner state={state} data={data} />
                <DocumentUpdatesBanner state={state} data={data} />
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="announcements" className="mt-5">
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <EmptyState icon={Megaphone} title={t("no_data")} />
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
        </TabsContent>

        {pendingForms.length > 0 && (
          <TabsContent value="forms" className="mt-5">
            <div className="space-y-3" data-testid="student-pending-forms-list">
              {pendingForms.map((form) => (
                <div
                  key={form.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-slate-50/50 p-3.5 sm:p-4 transition-colors hover:border-primary/30 hover:bg-white"
                  data-testid={`pending-form-${form.id}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
                      <ClipboardList className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">
                          {form.title}
                        </h3>
                        {form.use_location && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            <MapPin className="h-2.5 w-2.5" />
                            <span dir="ltr">GPS</span>
                          </span>
                        )}
                      </div>
                      {form.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {form.description}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                        <span>
                          {form.question_count} {t("form_questions")}
                        </span>
                        {form.closes_at && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span dir="ltr" className="tabular-nums">
                              {new Date(form.closes_at).toLocaleDateString()}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Button
                    asChild
                    variant="pillPrimary"
                    size="sm"
                    className="shrink-0 self-end sm:self-center gap-1.5"
                  >
                    <Link href={`/f/${form.id}`}>
                      <span>{t("fill_out_form")}</span>
                      <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
