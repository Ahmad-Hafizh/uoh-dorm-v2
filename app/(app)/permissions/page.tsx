"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CalendarCheck } from "lucide-react";
import { usePermissionsPage } from "./_lib/usePermissionsPage";
import { PermissionsHeader } from "./_components/PermissionsHeader";
import { PermissionsFilters } from "./_components/PermissionsFilters";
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
    rows,
    isStaff,
    loadError,
    retrying,
    retryLoad,
    filteredStaffRows,
    renderPermissionCard,
    studentEditTarget,
    setStudentEditTarget,
    cancellingPermission,
    setCancellingPermission,
    cancellingLoading,
    handleConfirmCancelTrip,
  } = state;

  return (
    <div className="mx-auto max-w-[1200px] space-y-5" data-testid="permissions-page">
      <PageHeader
        title={t("permissions")}
        subtitle={
          <span className="tabular-nums">
            {rows.length} {t("permissions").toLowerCase()}
          </span>
        }
        actions={<PermissionsHeader state={state} />}
      />

      {loadError ? (
        <ErrorState message={loadError} onRetry={retryLoad} retrying={retrying} />
      ) : (
        <>
          {/* Staff & Admin Search and Filter Controls */}
          <PermissionsFilters state={state} />

          {/* Permissions List: Staff/Admin filtered view */}
          {isStaff && (
            <div className="grid gap-4">
              {filteredStaffRows.length === 0 ? (
                <EmptyState icon={CalendarCheck} title={t("no_data")} />
              ) : (
                filteredStaffRows.map((r) => renderPermissionCard(r))
              )}
            </div>
          )}

          {/* Permissions List: Student Grouped Tabs (Active vs History) */}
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
