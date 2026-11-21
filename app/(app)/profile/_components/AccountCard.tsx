"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UserCircle2 } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";

export function AccountCard({ state }: { state: ProfilePageState }) {
  const { displayName, currentUser, isViewingStudent, academicStatus, lang, t } = state;
  return (
    <Card className="p-6 border-slate-200">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-primary/10 text-primary shrink-0">
          <UserCircle2 className="h-9 w-9" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold truncate">{displayName}</div>
          <div className="text-sm text-muted-foreground truncate">{currentUser?.email}</div>

          {/* Badges below user's email */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge className="bg-primary/10 text-primary hover:bg-primary/15 uppercase text-[10px]">
              {currentUser?.role}
            </Badge>

            {/* Show Academic Status badge ONLY when viewing student profile */}
            {isViewingStudent &&
              (academicStatus === "ACTIVE" ? (
                <Badge
                  variant="default"
                  className="text-[11px] font-medium"
                  data-testid="academic-status-badge"
                >
                  {lang === "ar" ? "منتظم" : t("status_active")}
                </Badge>
              ) : (
                <Badge
                  variant="destructive"
                  className="text-[11px] font-medium bg-amber-600 hover:bg-amber-700 text-white border-transparent"
                  data-testid="academic-status-badge"
                >
                  {lang === "ar" ? "مجاز / مؤجل" : t("status_on_leave")}
                </Badge>
              ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
