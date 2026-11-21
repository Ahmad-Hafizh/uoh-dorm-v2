"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { AlertTriangle, XCircle } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function CancelTripDialog({ state }: { state: PermissionsPageState }) {
  const {
    cancellingPermission,
    setCancellingPermission,
    t,
    cancellingLoading,
    handleConfirmCancelTrip,
  } = state;
  return (
    <Dialog open={!!cancellingPermission} onOpenChange={(o) => !o && setCancellingPermission(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-rose-600 mb-1">
            <AlertTriangle className="h-5 w-5" />
            <DialogTitle className="text-rose-900">{t("cancel_trip_confirm_title")}</DialogTitle>
          </div>
        </DialogHeader>
        <div className="py-2 text-sm text-slate-600 leading-relaxed">
          {t("cancel_trip_confirm_desc")}
        </div>
        <DialogFooter className="gap-2 sm:gap-0 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCancellingPermission(null)}
            disabled={cancellingLoading}
          >
            {t("keep_permission")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmCancelTrip}
            disabled={cancellingLoading}
            className="bg-rose-600 hover:bg-rose-700 gap-1.5"
          >
            <XCircle className="h-4 w-4" />
            {t("confirm_cancel_trip")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
