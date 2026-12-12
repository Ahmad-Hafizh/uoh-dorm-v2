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

  const {
    t,
    loadError,
    retrying,
    retryLoad,
    deleteTarget,
    setDeleteTarget,
    deleting,
    confirmDelete,
    revokeTarget,
    setRevokeTarget,
    revoking,
    confirmRevoke,
  } = state;

  return (
    <div className="w-full space-y-5" data-testid="staff-page">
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
        confirmLabel={t("staff_delete_account")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(next) => !next && !revoking && setRevokeTarget(null)}
        title={t("staff_revoke_confirm_title")}
        description={t("staff_revoke_confirm_desc").replace("{name}", revokeTarget?.name ?? "")}
        confirmLabel={t("staff_revoke_access_btn")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={revoking}
        onConfirm={confirmRevoke}
      />
    </div>
  );
}
