"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/EmptyState";
import { CalendarCheck, Clock } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function PermissionsTabs({ state }: { state: PermissionsPageState }) {
  const { isStaff, t, activeStudentRows, historyStudentRows, renderPermissionCard } = state;

  if (isStaff) return null;

  return (
    <Tabs defaultValue="active" className="w-full space-y-4">
      <TabsList variant="pill">
        <TabsTrigger value="active">
          <Clock className="h-3.5 w-3.5" />
          <span>{t("active_in_progress")}</span>
          {activeStudentRows.length > 0 && (
            <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
              {activeStudentRows.length}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="history">
          <CalendarCheck className="h-3.5 w-3.5" />
          <span>{t("permission_history")}</span>
          {historyStudentRows.length > 0 && (
            <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
              {historyStudentRows.length}
            </span>
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="active" className="space-y-4">
        {activeStudentRows.length === 0 ? (
          <EmptyState icon={Clock} title={t("no_active_permissions")} />
        ) : (
          activeStudentRows.map((r) => renderPermissionCard(r))
        )}
      </TabsContent>

      <TabsContent value="history" className="space-y-4">
        {historyStudentRows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title={t("no_history_permissions")} />
        ) : (
          historyStudentRows.map((r) => renderPermissionCard(r))
        )}
      </TabsContent>
    </Tabs>
  );
}
