"use client";

import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useAnnouncementsPage } from "./_lib/useAnnouncementsPage";
import { AnnouncementsHeader } from "./_components/AnnouncementsHeader";
import { AnnouncementsWorkspace } from "./_components/AnnouncementsWorkspace";
import { AnnouncementDetailDialog } from "./_components/AnnouncementDetailDialog";
import { AnnouncementsPageSkeleton } from "./_components/AnnouncementsPageSkeleton";

// ── Main Screen: Announcements (v2.1) ─────────────────────────────────────────
export default function AnnouncementsPage() {
  const state = useAnnouncementsPage();
  if (!state.loaded) return <AnnouncementsPageSkeleton />;
  const {
    t,
    loadError,
    retrying,
    retryLoad,
    deleteTarget,
    setDeleteTarget,
    deleting,
    confirmDelete,
  } = state;

  return (
    <div className="w-full space-y-5" data-testid="announcements-page">
      {/* ── Minimal v2.1 Header + New/Edit Dialog ─────────────────── */}
      <AnnouncementsHeader state={state} />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        /* ── Unified Workspace Card: Toolbar + Editorial Feed + Pagination */
        <AnnouncementsWorkspace state={state} />
      )}

      {/* ── Announcement Detail Reader Modal / Bottom Sheet ───────── */}
      <AnnouncementDetailDialog state={state} />

      {/* ── Delete Announcement Confirmation ──────────────────────── */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && !deleting && setDeleteTarget(null)}
        title={t("ann_delete_confirm_title")}
        description={t("ann_delete_confirm_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
