"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { usePermissionsPage } from "./_lib/usePermissionsPage";
import { PermissionsHeader } from "./_components/PermissionsHeader";
import { PermissionsKpiRow } from "./_components/PermissionsKpiRow";
import { PermissionsWorkspaceCard } from "./_components/PermissionsWorkspaceCard";
import { PermissionsTabs } from "./_components/PermissionsTabs";
import { RejectPermissionDialog } from "./_components/RejectPermissionDialog";
import { UpdatePermissionDialog } from "./_components/UpdatePermissionDialog";
import { PermissionForm } from "./_components/PermissionForm";
import { PermissionSettingsDialog } from "./_components/PermissionSettingsDialog";
import { OutsideGeofenceDialog } from "./_components/OutsideGeofenceDialog";
import { PermissionsPageSkeleton } from "./_components/PermissionsPageSkeleton";

export default function PermissionsPage() {
  const state = usePermissionsPage();
  if (!state.loaded) return <PermissionsPageSkeleton />;
  const {
    t,
    loadError,
    retrying,
    retryLoad,
    studentEditTarget,
    setStudentEditTarget,
    cancellingPermission,
    setCancellingPermission,
    cancellingLoading,
    handleConfirmCancelTrip,
  } = state;

  return (
    <div className="w-full space-y-5" data-testid="permissions-page">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] sm:text-2xl font-bold tracking-tight text-slate-900">
          {t("permissions")}
        </h1>

        <PermissionsHeader state={state} />
      </div>

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* Staff & Admin: 4-Column Bento KPI Row + Unified Workspace Card */}
          <PermissionsKpiRow state={state} />
          <PermissionsWorkspaceCard state={state} />

          {/* Student: Grouped Tabs (Active vs History) */}
          <PermissionsTabs state={state} />
        </>
      )}

      {/* Shortcut Reject Popup (Note is Optional) */}
      <RejectPermissionDialog state={state} />

      {/* Staff Full Review & Edit Dialog */}
      <UpdatePermissionDialog state={state} />

      {/* Student Edit PENDING Permission Dialog */}
      <Dialog open={!!studentEditTarget} onOpenChange={(o) => !o && setStudentEditTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("edit_permission")}</DialogTitle>
            <DialogDescription>{t("perm_edit_dialog_desc")}</DialogDescription>
          </DialogHeader>
          <PermissionForm mode="edit" state={state} />
        </DialogContent>
      </Dialog>

      {/* Admin Permission Settings Dialog (Tabs: Note & Geofence) */}
      <PermissionSettingsDialog state={state} />

      {/* Outside Geofence Alert Modal */}
      <OutsideGeofenceDialog state={state} />

      {/* Confirmation Dialog for Cancelling Approved Journey */}
      <ConfirmDialog
        open={!!cancellingPermission}
        onOpenChange={(o) => !o && setCancellingPermission(null)}
        title={t("cancel_trip_confirm_title")}
        description={t("cancel_trip_confirm_desc")}
        confirmLabel={t("confirm_cancel_trip")}
        cancelLabel={t("keep_permission")}
        variant="destructive"
        loading={cancellingLoading}
        onConfirm={handleConfirmCancelTrip}
      />
    </div>
  );
}
