"use client";

import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { UserCircle2 } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";

export function AccountCard({ state }: { state: ProfilePageState }) {
  const { displayName, displayEmail, displayRole, isViewingStudent, profile, academicStatus, t } =
    state;

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <div className="grid h-14 w-14 sm:h-16 sm:w-16 place-items-center rounded-full bg-primary/10 text-primary shrink-0">
          <UserCircle2 className="h-8 w-8 sm:h-9 sm:w-9" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
            {displayName}
          </div>
          {displayEmail && (
            <div className="mt-0.5 text-sm text-slate-500 truncate">
              <span dir="ltr" className="inline-block tabular-nums">
                {displayEmail}
              </span>
            </div>
          )}

          {/* Badges below user's email */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {displayRole && <StatusBadge status={displayRole} />}

            {/* Show Academic Status badge ONLY when viewing student profile */}
            {isViewingStudent && profile && (
              <span data-testid="academic-status-badge">
                <StatusBadge
                  status={academicStatus === "ACTIVE" ? "active" : "on_leave"}
                  label={academicStatus === "ACTIVE" ? t("status_active") : t("status_on_leave")}
                  dot
                />
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
