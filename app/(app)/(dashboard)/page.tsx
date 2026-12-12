"use client";

import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks, PageSkeleton } from "@/components/shared/PageSkeleton";
import { AdminDashboard } from "./_components/AdminDashboard";
import { StudentDashboard } from "./_components/StudentDashboard";

export default function DashboardPage() {
  const { user } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const { t } = useI18n();

  if (user === null) {
    return (
      <PageSkeleton title={t("dashboard")} actions={3} label={t("loading")}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <CardBlock className="col-span-2 lg:col-span-1 h-[116px] rounded-card" />
          <CardBlocks count={3} className="h-[116px] rounded-card" />
        </div>
        <CardBlock className="h-[296px] rounded-card" />
      </PageSkeleton>
    );
  }

  return workspaceMode === "student" ? <StudentDashboard /> : <AdminDashboard />;
}
