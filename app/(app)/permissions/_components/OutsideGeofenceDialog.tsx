"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { MapPinOff, RotateCcw } from "lucide-react";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

export function OutsideGeofenceDialog({ state }: { state: PermissionsPageState }) {
  const { outsideGeofenceInfo, setOutsideGeofenceInfo, t, handleStudentReturnWithGeofence } = state;
  return (
    <Dialog open={!!outsideGeofenceInfo} onOpenChange={(o) => !o && setOutsideGeofenceInfo(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-rose-600 mb-1">
            <MapPinOff className="h-5 w-5" />
            <DialogTitle className="text-rose-900">{t("outside_geofence_title")}</DialogTitle>
          </div>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm text-slate-700">
          <p className="leading-relaxed">{t("outside_geofence_alert_msg")}</p>
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs space-y-1.5">
            <div>
              <strong>{t("dorm_location_name")}:</strong> {outsideGeofenceInfo?.dormName}
            </div>
            <div>
              <strong>{t("current_distance")}</strong>{" "}
              <span className="text-rose-700 font-bold tabular-nums">
                {outsideGeofenceInfo?.distance} m
              </span>
            </div>
            <div>
              <strong>{t("max_allowed_radius")}</strong>{" "}
              <span className="text-emerald-700 font-bold tabular-nums">
                {outsideGeofenceInfo?.maxRadius} m
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("outside_geofence_footer_note")}</p>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOutsideGeofenceInfo(null)}>
            {t("close")}
          </Button>
          {outsideGeofenceInfo && (
            <Button
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
              onClick={() => {
                const id = outsideGeofenceInfo.permissionId;
                setOutsideGeofenceInfo(null);
                handleStudentReturnWithGeofence(id);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("retry_location")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
