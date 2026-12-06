"use client";

import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useAnnouncementsPage } from "./_lib/useAnnouncementsPage";
import { AnnouncementsHeader } from "./_components/AnnouncementsHeader";
import { AnnouncementsFilters } from "./_components/AnnouncementsFilters";
import { AnnouncementsList } from "./_components/AnnouncementsList";
import { AnnouncementDetailDialog } from "./_components/AnnouncementDetailDialog";
import { AnnouncementsPageSkeleton } from "./_components/AnnouncementsPageSkeleton";

// ── Main Screen: Announcements ────────────────────────────────────────────────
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
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="announcements-page">
      {/* ── Page Header ────────────────────────────────────────────── */}
      <AnnouncementsHeader state={state} />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* ── Search Bar, Category Dropdown & Filter Tabs ─────────── */}
          <AnnouncementsFilters state={state} />

          {/* ── Announcements Cards List ────────────────────────────── */}
          <AnnouncementsList state={state} />
        </>
      )}

      {/* ── Announcement Detail Popup (marks seen on open) ──────────── */}
      <AnnouncementDetailDialog state={state} />

      {/* ── Delete Announcement Confirmation ────────────────────────── */}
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
