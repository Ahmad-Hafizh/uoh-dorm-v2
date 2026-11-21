"use client";

import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarCheck } from "lucide-react";
import { usePermissionsPage } from "./_lib/usePermissionsPage";
import { PermissionsHeader } from "./_components/PermissionsHeader";
import { PermissionsFilters } from "./_components/PermissionsFilters";
import { PermissionsTabs } from "./_components/PermissionsTabs";
import { RejectPermissionDialog } from "./_components/RejectPermissionDialog";
import { UpdatePermissionDialog } from "./_components/UpdatePermissionDialog";
import { EditPermissionForm } from "./_components/EditPermissionForm";
import { PermissionSettingsDialog } from "./_components/PermissionSettingsDialog";
import { OutsideGeofenceDialog } from "./_components/OutsideGeofenceDialog";
import { CancelTripDialog } from "./_components/CancelTripDialog";
import { PermissionsPageSkeleton } from "./_components/PermissionsPageSkeleton";

export default function PermissionsPage() {
  const state = usePermissionsPage();
  if (!state.loaded) return <PermissionsPageSkeleton />;
  const {
    t,
    rows,
    isStaff,
    filteredStaffRows,
    renderPermissionCard,
    studentEditTarget,
    setStudentEditTarget,
  } = state;
  return (
    <div className="space-y-6" data-testid="permissions-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t("permissions")}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {rows.length} {t("permissions").toLowerCase()}
          </p>
        </div>

        <PermissionsHeader state={state} />
      </div>

      {/* Staff & Admin Search and Filter Controls */}
      <PermissionsFilters state={state} />

      {/* Permissions List: Staff/Admin filtered view */}
      {isStaff && (
        <div className="grid gap-4">
          {filteredStaffRows.length === 0 ? (
            <Card className="p-10 border-slate-200 text-center text-muted-foreground border-dashed">
              <CalendarCheck className="h-8 w-8 mx-auto mb-2 opacity-50" />
              {t("no_data")}
            </Card>
          ) : (
            filteredStaffRows.map((r) => renderPermissionCard(r))
          )}
        </div>
      )}

      {/* Permissions List: Student Grouped Tabs (Active vs History) */}
      <PermissionsTabs state={state} />

      {/* Shortcut Reject Popup (Note is Optional) */}
      <RejectPermissionDialog state={state} />

      {/* Staff Full Review & Edit Dialog */}
      <UpdatePermissionDialog state={state} />

      {/* Student Edit PENDING Permission Dialog */}
      <Dialog open={!!studentEditTarget} onOpenChange={(o) => !o && setStudentEditTarget(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("edit_permission")}</DialogTitle>
          </DialogHeader>
          <EditPermissionForm state={state} />
        </DialogContent>
      </Dialog>

      {/* Admin Permission Settings Dialog (Tabs: Note & Geofence) */}
      <PermissionSettingsDialog state={state} />

      {/* Outside Geofence Alert Modal */}
      <OutsideGeofenceDialog state={state} />

      {/* Confirmation Dialog for Cancelling Approved Journey */}
      <CancelTripDialog state={state} />
    </div>
  );
}
