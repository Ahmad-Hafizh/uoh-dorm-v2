"use client";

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
  return (
    <div className="space-y-6" data-testid="announcements-page">
      {/* ── Page Header ────────────────────────────────────────────── */}
      <AnnouncementsHeader state={state} />

      {/* ── Search Bar, Category Dropdown & Filter Tabs ─────────────── */}
      <AnnouncementsFilters state={state} />

      {/* ── Announcements Cards List ────────────────────────────────── */}
      <AnnouncementsList state={state} />

      {/* ── Announcement Detail Popup (marks seen on open) ──────────── */}
      <AnnouncementDetailDialog state={state} />
    </div>
  );
}
