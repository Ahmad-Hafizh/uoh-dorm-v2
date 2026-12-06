"use client";

import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useStaffPage } from "./_lib/useStaffPage";
import { StaffHeader } from "./_components/StaffHeader";
import { StaffTable } from "./_components/StaffTable";
import { StaffPageSkeleton } from "./_components/StaffPageSkeleton";

export default function StaffPage() {
  const state = useStaffPage();
  if (!state.loaded) return <StaffPageSkeleton />;

  const { t, loadError, retrying, retryLoad, deleteTarget, setDeleteTarget, deleting, confirmDelete } =
    state;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="staff-page">
      <StaffHeader state={state} />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <StaffTable state={state} />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => !next && !deleting && setDeleteTarget(null)}
        title={t("staff_delete_confirm_title")}
        description={t("staff_delete_confirm_desc").replace("{name}", deleteTarget?.name ?? "")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
