"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Sliders } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";
import { NewPermissionForm } from "./NewPermissionForm";

export function PermissionsHeader({ state }: { state: PermissionsPageState }) {
  const {
    isAdmin,
    setDefaultNoteForm,
    permissionSettings,
    setGeofenceForm,
    geofenceSettings,
    setOpenAdminSettings,
    t,
    isStaff,
    openNew,
    setOpenNew,
  } = state;
  return (
    <div className="flex items-center gap-2">
      {/* Admin Permission Settings Button (Admin Only) */}
      {isAdmin && (
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            setDefaultNoteForm(permissionSettings.default_approval_note);
            setGeofenceForm(geofenceSettings);
            setOpenAdminSettings(true);
          }}
          data-testid="permission-settings-btn"
        >
          <Sliders className="h-4 w-4 text-emerald-600" />
          {t("permission_settings")}
        </Button>
      )}

      {/* Student New Permission Button */}
      {!isStaff && (
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="new-permission-btn">
              <Plus className="h-4 w-4" />
              {t("new_permission")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("new_permission")}</DialogTitle>
            </DialogHeader>
            <NewPermissionForm state={state} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
