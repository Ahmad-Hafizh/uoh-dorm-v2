"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CalendarCheck, Clock } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function PermissionsTabs({ state }: { state: PermissionsPageState }) {
  const { isStaff, t, activeStudentRows, historyStudentRows, renderPermissionCard } = state;
  return (
    <>
      {!isStaff && (
        <Tabs defaultValue="active" className="w-full">
          <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2">
            <TabsTrigger value="active" className="gap-2">
              <Clock className="h-4 w-4" />
              {t("active_in_progress")}
              {activeStudentRows.length > 0 && (
                <Badge
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] bg-primary/10 text-primary"
                >
                  {activeStudentRows.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <CalendarCheck className="h-4 w-4" />
              {t("permission_history")}
              {historyStudentRows.length > 0 && (
                <Badge
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] bg-slate-100 text-slate-700"
                >
                  {historyStudentRows.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="mt-4 space-y-4">
            {activeStudentRows.length === 0 ? (
              <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
                <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                {t("no_active_permissions")}
              </Card>
            ) : (
              activeStudentRows.map((r) => renderPermissionCard(r))
            )}
          </TabsContent>

          <TabsContent value="history" className="mt-4 space-y-4">
            {historyStudentRows.length === 0 ? (
              <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
                <CalendarCheck className="h-8 w-8 mx-auto mb-2 opacity-50" />
                {t("no_history_permissions")}
              </Card>
            ) : (
              historyStudentRows.map((r) => renderPermissionCard(r))
            )}
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
