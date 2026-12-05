"use client";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CheckCircle2, Loader2 } from "lucide-react";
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
  const isBusy = acknowledging === a.id;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <span>— {a.author_name}</span>

        {/* Staff: View Acknowledged Count */}
        {isStaff && isUrgentOrPinned && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 tabular-nums">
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
            <StatusBadge tone="success" label={t("acknowledged_badge")} />
          ) : (
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={(e) => {
                e.stopPropagation();
                void handleAcknowledge(a.id);
              }}
              disabled={isBusy}
              className="gap-1.5 border-amber-300 bg-amber-50 font-medium text-amber-900 hover:bg-amber-100"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-700" />
              )}
              <span>{t("acknowledge_btn")}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
