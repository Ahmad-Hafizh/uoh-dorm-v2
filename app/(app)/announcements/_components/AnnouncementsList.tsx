"use client";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { Megaphone } from "lucide-react";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { AnnouncementCardBody } from "./AnnouncementCardBody";
import { AnnouncementEditActions } from "./AnnouncementEditActions";

export function AnnouncementsList({ state }: { state: AnnouncementsPageState }) {
  const { filteredRows, t, lang, expandedCards, isStaff, openAnnouncement } = state;

  if (filteredRows.length === 0) {
    return <EmptyState icon={Megaphone} title={t("no_data")} />;
  }

  return (
    <div className="grid gap-4">
      {filteredRows.map((a) => {
        const title = lang === "ar" ? a.title_ar : a.title_en;
        const body = lang === "ar" ? a.body_ar : a.body_en;
        const isUrgent = a.category === "URGENT";
        const isExpanded = expandedCards.has(a.id);
        const isLong = body.length > 220;
        const isUrgentOrPinned = isUrgent || a.pinned;
        const isUnseen = !isStaff && a.has_seen === false;

        return (
          <Card
            key={a.id}
            onClick={() => openAnnouncement(a)}
            className={`cursor-pointer p-4 sm:p-5 transition-all duration-200 ${
              isUrgent
                ? "border-rose-300 bg-rose-50/40 ring-1 ring-rose-200"
                : a.pinned
                  ? "border-primary/30 bg-primary/[0.02] ring-1 ring-primary/15"
                  : "hover:border-primary/30"
            } ${isUnseen ? "border-s-4 border-s-primary" : ""}`}
            data-testid={`ann-${a.id}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <AnnouncementCardBody
                state={state}
                a={a}
                isUrgent={isUrgent}
                title={title}
                isExpanded={isExpanded}
                isLong={isLong}
                body={body}
                isUrgentOrPinned={isUrgentOrPinned}
              />

              {/* Staff Action Controls: Edit, Pin/Unpin, Delete */}
              <div onClick={(e) => e.stopPropagation()}>
                <AnnouncementEditActions state={state} a={a} />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
