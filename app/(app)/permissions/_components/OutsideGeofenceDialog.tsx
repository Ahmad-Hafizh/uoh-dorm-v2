"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
      <DialogContent size="sm" mobileStyle="center">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2 text-rose-600">
            <MapPinOff className="h-5 w-5 shrink-0" />
            <DialogTitle className="text-rose-900">{t("outside_geofence_title")}</DialogTitle>
          </div>
          <DialogDescription className="leading-relaxed">
            {t("outside_geofence_alert_msg")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-1 text-sm text-slate-700">
          <div className="space-y-1.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs">
            <div>
              <strong>{t("dorm_location_name")}:</strong> {outsideGeofenceInfo?.dormName}
            </div>
            <div>
              <strong>{t("current_distance")}</strong>{" "}
              <span dir="ltr" className="inline-block font-bold text-rose-700 tabular-nums">
                {outsideGeofenceInfo?.distance} m
              </span>
            </div>
            <div>
              <strong>{t("max_allowed_radius")}</strong>{" "}
              <span dir="ltr" className="inline-block font-bold text-emerald-700 tabular-nums">
                {outsideGeofenceInfo?.maxRadius} m
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("outside_geofence_footer_note")}</p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOutsideGeofenceInfo(null)}
            className="w-full sm:w-auto"
          >
            {t("close")}
          </Button>
          {outsideGeofenceInfo && (
            <Button
              className="w-full sm:w-auto gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => {
                const id = outsideGeofenceInfo.permissionId;
                setOutsideGeofenceInfo(null);
                handleStudentReturnWithGeofence(id);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("retry_location")}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
