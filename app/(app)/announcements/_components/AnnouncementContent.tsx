"use client";

import { Button } from "@/components/ui/button";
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
      <div className={!isExpanded && isLong ? "relative line-clamp-3 overflow-hidden" : ""}>
        <RichTextContent text={body} />
      </div>
      {isLong && (
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            toggleExpand(a.id);
          }}
          className="mt-1.5 h-auto min-h-0 gap-1 p-0 text-xs font-medium text-primary"
        >
          {isExpanded ? (
            <>
              <span>{t("show_less")}</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <span>{t("read_more")}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </Button>
      )}
    </div>
  );
}
