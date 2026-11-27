"use client";

import { Card } from "@/components/ui/card";
import { Megaphone } from "lucide-react";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";
import { AnnouncementCardBody } from "./AnnouncementCardBody";
import { AnnouncementEditActions } from "./AnnouncementEditActions";

export function AnnouncementsList({ state }: { state: AnnouncementsPageState }) {
  const { filteredRows, t, lang, expandedCards, isStaff, openAnnouncement } = state;
  return (
    <div className="grid gap-4">
      {filteredRows.length === 0 && (
        <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
          <Megaphone className="h-8 w-8 mx-auto mb-2 opacity-50" />
          {t("no_data")}
        </Card>
      )}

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
            className={`p-5 transition-all duration-200 cursor-pointer ${
              isUrgent
                ? "border-red-300 bg-red-50/30 ring-1 ring-red-200/50"
                : a.pinned
                  ? "border-primary/30 ring-1 ring-primary/20 bg-primary/[0.02]"
                  : "border-slate-200 hover:border-primary/30"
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
