"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Sliders } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";
import { PermissionForm } from "./PermissionForm";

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
    <>
      {/* Admin Permission Settings Button (Admin Only) */}
      {isAdmin && (
        <Button
          variant="pillSecondary"
          className="w-full sm:w-auto gap-1.5"
          onClick={() => {
            setDefaultNoteForm(permissionSettings.default_approval_note);
            setGeofenceForm(geofenceSettings);
            setOpenAdminSettings(true);
          }}
          data-testid="permission-settings-btn"
        >
          <Sliders className="h-3.5 w-3.5 text-emerald-600" />
          <span>{t("permission_settings")}</span>
        </Button>
      )}

      {/* Student New Permission Button */}
      {!isStaff && (
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button
              variant="pillPrimary"
              className="w-full sm:w-auto gap-1.5"
              data-testid="new-permission-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("new_permission")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{t("new_permission")}</DialogTitle>
              <DialogDescription>{t("perm_new_dialog_desc")}</DialogDescription>
            </DialogHeader>
            <PermissionForm mode="new" state={state} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
