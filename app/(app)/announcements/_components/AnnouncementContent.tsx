"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { RichTextContent } from "@/components/shared/RichTextContent";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementContent({
  state,
  isExpanded,
  isLong,
  body,
  a,
}: {
  state: AnnouncementsPageState;
  isExpanded: boolean;
  isLong: boolean;
  body: string;
  a: Announcement;
}) {
  const { toggleExpand, t } = state;
  return (
    <div className="mt-2">
      <div className={!isExpanded && isLong ? "line-clamp-3 overflow-hidden relative" : ""}>
        <RichTextContent text={body} />
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => toggleExpand(a.id)}
          className="text-xs text-primary font-medium hover:underline mt-1.5 inline-flex items-center gap-0.5 cursor-pointer"
        >
          {isExpanded ? (
            <>
              <span>{t("show_less")}</span>
              <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              <span>{t("read_more")}</span>
              <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
