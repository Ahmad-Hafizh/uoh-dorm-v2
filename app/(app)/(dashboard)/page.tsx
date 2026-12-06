"use client";

import { useSession } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/auth-client";
import { useI18n } from "@/context/I18nContext";
import { CardBlock, CardBlocks, PageSkeleton } from "@/components/shared/PageSkeleton";
import { AdminDashboard } from "./_components/AdminDashboard";
import { StudentDashboard } from "./_components/StudentDashboard";

export default function DashboardPage() {
  const { data: session } = useSession();
  const { t } = useI18n();
  const role = (session?.user as SessionUser | undefined)?.role;

  if (!role) {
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

  return role === "STUDENT" ? <StudentDashboard /> : <AdminDashboard />;
}
