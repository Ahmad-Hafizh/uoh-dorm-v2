"use client";

import { useComplaintsPage } from "./_lib/useComplaintsPage";
import { ComplaintsHeader } from "./_components/ComplaintsHeader";
import { ComplaintsFilters } from "./_components/ComplaintsFilters";
import { ComplaintsTable } from "./_components/ComplaintsTable";
import { NewTicketDialog } from "./_components/NewTicketDialog";
import { TicketDetailModal } from "./_components/TicketDetailModal";
import { CategoryManagerModal } from "./_components/CategoryManagerModal";
import { ComplaintsPageSkeleton } from "./_components/ComplaintsPageSkeleton";

export default function ComplaintsPage() {
  const state = useComplaintsPage();
  if (!state.loaded) return <ComplaintsPageSkeleton />;
  const {
    selectedTicket,
    staffList,
    setSelectedTicket,
    refreshCurrentTicket,
    openCategoriesModal,
    categories,
    setOpenCategoriesModal,
    load,
  } = state;
  return (
    <div className="space-y-6" data-testid="complaints-page">
      {/* Header */}
      <ComplaintsHeader state={state} />

      {/* Filter & Search Toolbar */}
      <ComplaintsFilters state={state} />

      {/* Main Content Area */}
      <ComplaintsTable state={state} />

      {/* New Ticket Modal */}
      <NewTicketDialog state={state} />

      {/* Ticket Detail & Communication View Modal */}
      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          staffList={staffList}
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
