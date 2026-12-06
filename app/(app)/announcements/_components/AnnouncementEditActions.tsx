"use client";

import { Button } from "@/components/ui/button";
import { Trash2, Pin, Pencil, Loader2 } from "lucide-react";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementEditActions({
  state,
  a,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
}) {
  const { isStaff, openEdit, t, togglePin, pinningId, setDeleteTarget } = state;

  if (!isStaff) return null;

  const isPinning = pinningId === a.id;

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => openEdit(a)}
        title={t("edit_announcement")}
        aria-label={t("edit_announcement")}
        data-testid={`edit-ann-${a.id}`}
        className="text-muted-foreground hover:text-primary"
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={isPinning}
        onClick={() => void togglePin(a)}
        title={a.pinned ? t("unpin") : t("pin")}
        aria-label={a.pinned ? t("unpin") : t("pin")}
        data-testid={`pin-ann-${a.id}`}
        className={
          a.pinned
            ? "text-primary hover:text-primary/80"
            : "text-muted-foreground hover:text-primary"
        }
      >
        {isPinning ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Pin className={`h-4 w-4 ${a.pinned ? "fill-primary" : ""}`} />
        )}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
        onClick={() => setDeleteTarget(a)}
        data-testid={`delete-ann-${a.id}`}
        title={t("delete")}
        aria-label={t("delete")}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
