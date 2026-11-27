"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, CheckCircle2 } from "lucide-react";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementAcknowledgements({
  state,
  a,
  isUrgentOrPinned,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
  isUrgentOrPinned: boolean;
}) {
  const { isStaff, t, handleAcknowledge, acknowledging } = state;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-2.5 border-t border-slate-100 text-[11px] text-muted-foreground">
      <div className="flex items-center gap-2 flex-wrap">
        <span>— {a.author_name}</span>

        {/* Staff: View Acknowledged Count */}
        {isStaff && isUrgentOrPinned && (
          <span className="flex items-center gap-1 font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
            <CheckCircle2 className="h-3 w-3" />
            <span>
              {a.acknowledged_count || 0} {t("acknowledged_count")}
            </span>
          </span>
        )}
      </div>

      {/* Student: Acknowledgment Button / Badge for Urgent or Pinned */}
      {!isStaff && isUrgentOrPinned && (
        <div>
          {a.has_acknowledged ? (
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 gap-1 text-[11px] font-medium h-6">
              <Check className="h-3 w-3 text-emerald-700" />
              <span>{t("acknowledged_badge")}</span>
            </Badge>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                void handleAcknowledge(a.id);
              }}
              disabled={acknowledging === a.id}
              className="h-7 text-xs gap-1.5 border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 font-medium"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-700" />
              <span>{t("acknowledge_btn")}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
