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
import { Download, Plus, Sliders } from "lucide-react";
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
    handleExportCsv,
    t,
    isStaff,
    openNew,
    setOpenNew,
  } = state;

  return (
    <div className="flex items-center gap-2">
      {/* Staff Export CSV circular button */}
      {isStaff && (
        <button
          type="button"
          onClick={handleExportCsv}
          title={t("dash_export_csv")}
          aria-label={t("dash_export_csv")}
          data-testid="permissions-export-btn"
          className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Admin Permission Settings Pill (Admin Only) */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            setDefaultNoteForm(permissionSettings.default_approval_note);
            setGeofenceForm(geofenceSettings);
            setOpenAdminSettings(true);
          }}
          data-testid="permission-settings-btn"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        >
          <Sliders className="h-3.5 w-3.5 text-slate-500" />
          <span>{t("permission_settings")}</span>
        </button>
      )}

      {/* New Permission Button (Student or Staff/Admin on behalf of student) */}
      <Dialog open={openNew} onOpenChange={setOpenNew}>
        <DialogTrigger asChild>
          <Button
            variant="pillPrimary"
            className="h-9 gap-1.5 px-4 text-xs font-semibold"
            data-testid="new-permission-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("new_permission")}</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("new_permission")}</DialogTitle>
            <DialogDescription>{t("perm_new_dialog_desc")}</DialogDescription>
          </DialogHeader>
          <PermissionForm mode="new" state={state} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
