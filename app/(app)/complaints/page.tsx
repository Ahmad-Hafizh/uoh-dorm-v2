"use client";

import { ErrorState } from "@/components/shared/ErrorState";
import { useComplaintsPage } from "./_lib/useComplaintsPage";
import { ComplaintsHeader } from "./_components/ComplaintsHeader";
import { ComplaintsKpiRow } from "./_components/ComplaintsKpiRow";
import { ComplaintsWorkspaceCard } from "./_components/ComplaintsWorkspaceCard";
import { NewTicketDialog } from "./_components/NewTicketDialog";
import { TicketDetailModal } from "./_components/TicketDetailModal";
import { CategoryManagerModal } from "./_components/CategoryManagerModal";
import { ComplaintsPageSkeleton } from "./_components/ComplaintsPageSkeleton";

export default function ComplaintsPage() {
  const state = useComplaintsPage();
  if (!state.loaded) return <ComplaintsPageSkeleton />;
  const {
    t,
    loadError,
    retrying,
    retryLoad,
    selectedTicket,
    detailMode,
    staffList,
    setSelectedTicket,
    refreshCurrentTicket,
    openCategoriesModal,
    categories,
    setOpenCategoriesModal,
    load,
  } = state;

  return (
    <div className="w-full space-y-5" data-testid="complaints-page">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="type-page-title font-bold tracking-tight text-slate-900">
          {t("complaints")}
        </h1>

        <ComplaintsHeader state={state} />
      </div>

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* Staff & Admin: 4-Column Minimal KPI Row */}
          <ComplaintsKpiRow state={state} />

          {/* Unified Complaints Workspace Card (Toolbar + Table/Kanban + Pagination) */}
          <ComplaintsWorkspaceCard state={state} />
        </>
      )}

      {/* New Ticket Modal */}
      <NewTicketDialog state={state} />

      {/* Ticket Detail & Communication View Modal */}
      {selectedTicket && (
        <TicketDetailModal
          key={`${selectedTicket.id}-${detailMode}`}
          ticket={selectedTicket}
          staffList={staffList}
          initialMobileView={detailMode}
          onClose={() => setSelectedTicket(null)}
          onRefresh={(updated) => refreshCurrentTicket(selectedTicket.id, updated)}
          onDeleted={() => {
            setSelectedTicket(null);
            return load();
          }}
        />
      )}

      {/* Category Management Modal (Admin Only) */}
      {openCategoriesModal && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setOpenCategoriesModal(false)}
          onReload={load}
        />
      )}
    </div>
  );
}
