"use client";

import { Button } from "@/components/ui/button";
import { Trash2, Pin, Pencil } from "lucide-react";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementEditActions({
  state,
  a,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
}) {
  const { isStaff, openEdit, t, togglePin, del } = state;
  return (
    <>
      {isStaff && (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(a)}
            title={t("edit_announcement")}
            data-testid={`edit-ann-${a.id}`}
            className="text-muted-foreground hover:text-primary"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => togglePin(a)}
            title={a.pinned ? t("unpin") : t("pin")}
            data-testid={`pin-ann-${a.id}`}
            className={
              a.pinned
                ? "text-primary hover:text-primary/80"
                : "text-muted-foreground hover:text-primary"
            }
          >
            <Pin className={`h-4 w-4 ${a.pinned ? "fill-primary" : ""}`} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive/80"
            onClick={() => del(a.id)}
            data-testid={`delete-ann-${a.id}`}
            title={t("delete")}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </>
  );
}
