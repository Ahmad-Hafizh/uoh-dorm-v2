"use client";

import { CheckCheck, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { AnnouncementFormDialog } from "./AnnouncementFormDialog";

export function AnnouncementsHeader({ state }: { state: AnnouncementsPageState }) {
  const { t, rows, isStaff, openNew, markingAllSeen, markAllSeen } = state;
  const unseenCount = !isStaff ? rows.filter((a) => a.has_seen === false).length : 0;

  return (
    <>
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 print:hidden"
        data-testid="announcements-header"
      >
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("announcements")}
        </h1>

        <div className="flex items-center gap-2">
          {!isStaff && unseenCount > 0 && (
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => void markAllSeen()}
              disabled={markingAllSeen}
              className="gap-1.5"
              data-testid="mark-all-announcements-seen"
            >
              {markingAllSeen ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5 text-primary" />
              )}
              <span>{t("ann_mark_all_seen").replace("{count}", String(unseenCount))}</span>
            </Button>
          )}

          {isStaff && (
            <Button
              type="button"
              variant="pillPrimary"
              onClick={openNew}
              className="gap-1.5"
              data-testid="new-announcement-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="sm:hidden">{t("ann_new_short")}</span>
              <span className="hidden sm:inline">{t("new_announcement")}</span>
            </Button>
          )}
        </div>
      </div>

      {isStaff && <AnnouncementFormDialog state={state} />}
    </>
  );
}
