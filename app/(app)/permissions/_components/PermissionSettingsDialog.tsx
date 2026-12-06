"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import type { LatLng } from "@/components/shared/MapPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Crosshair, MapPin, Sliders, FileText, Loader2 } from "lucide-react";
import { DEFAULT_NOTES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

const MapPicker = dynamic(
  () => import("@/components/shared/MapPicker").then((m) => m.MapPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[240px] sm:h-[280px] w-full rounded-2xl" />,
  },
);

const isValidLat = (n: number) => Number.isFinite(n) && Math.abs(n) <= 90;
const isValidLng = (n: number) => Number.isFinite(n) && Math.abs(n) <= 180;

export function PermissionSettingsDialog({ state }: { state: PermissionsPageState }) {
  const {
    openAdminSettings,
    setOpenAdminSettings,
    t,
    handleSaveAdminSettings,
    defaultNoteForm,
    setDefaultNoteForm,
    geofenceForm,
    setGeofenceForm,
    savingSettings,
  } = state;

  const [latDraft, setLatDraft] = useState<string | null>(null);
  const [lngDraft, setLngDraft] = useState<string | null>(null);
  const [radiusDraft, setRadiusDraft] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const mapPoint: LatLng | null = useMemo(() => {
    if (isValidLat(geofenceForm.latitude) && isValidLng(geofenceForm.longitude)) {
      return {
        latitude: geofenceForm.latitude,
        longitude: geofenceForm.longitude,
      };
    }
    return null;
  }, [geofenceForm.latitude, geofenceForm.longitude]);

  const handleMapPointChange = (next: LatLng) => {
    setLatDraft(null);
    setLngDraft(null);
    setGeofenceForm((prev) => ({
      ...prev,
      latitude: next.latitude,
      longitude: next.longitude,
    }));
  };

  const handleLatInputChange = (raw: string) => {
    setLatDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() !== "" && isValidLat(parsed)) {
      setGeofenceForm((prev) => ({
        ...prev,
        latitude: parsed,
      }));
    }
  };

  const handleLngInputChange = (raw: string) => {
    setLngDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() !== "" && isValidLng(parsed)) {
      setGeofenceForm((prev) => ({
        ...prev,
        longitude: parsed,
      }));
    }
  };

  const handleUseCurrentLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error(t("geolocation_not_supported"));
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatDraft(null);
        setLngDraft(null);
        setGeofenceForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        toast.success(t("gps_acquired"));
        setLocatingGps(false);
      },
      (error) => {
        toast.error(
          error.code === error.PERMISSION_DENIED ? t("gps_permission_denied") : t("gps_error"),
        );
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleRadiusSliderChange = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      setRadiusDraft(null);
      setGeofenceForm((prev) => ({
        ...prev,
        radius_meters: Math.min(5000, Math.max(50, parsed)),
      }));
    }
  };

  const handleRadiusInputChange = (raw: string) => {
    setRadiusDraft(raw);
    const parsed = parseInt(raw, 10);
    if (raw.trim() !== "" && !Number.isNaN(parsed) && parsed >= 50 && parsed <= 5000) {
      setGeofenceForm((prev) => ({
        ...prev,
        radius_meters: parsed,
      }));
    }
  };

  const handleRadiusInputBlur = () => {
    if (radiusDraft !== null) {
      const parsed = parseInt(radiusDraft, 10);
      if (!Number.isNaN(parsed)) {
        setGeofenceForm((prev) => ({
          ...prev,
          radius_meters: Math.min(5000, Math.max(50, parsed)),
        }));
      }
      setRadiusDraft(null);
    }
  };

  const clampedRadius = Math.min(5000, Math.max(50, geofenceForm.radius_meters || 500));

  return (
    <Dialog
      open={openAdminSettings}
      onOpenChange={(o) => {
        if (!savingSettings) {
          setLatDraft(null);
          setLngDraft(null);
          setRadiusDraft(null);
          setOpenAdminSettings(o);
        }
      }}
    >
      <DialogContent className="sm:max-w-2xl p-0 gap-0 flex flex-col max-h-[90dvh] overflow-hidden">
        <form
          onSubmit={handleSaveAdminSettings}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <Tabs defaultValue="note" className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Sticky Header */}
            <div className="shrink-0 border-b border-border-subtle px-5 pt-5 pb-3.5 sm:px-6 pe-12">
              <DialogHeader className="text-start">
                <div className="mb-1 flex items-center gap-2 text-emerald-600">
                  <Sliders className="h-5 w-5 shrink-0" />
                  <DialogTitle className="text-slate-900">{t("permission_settings")}</DialogTitle>
                </div>
                <DialogDescription className="text-xs">
                  {t("permission_settings_desc")}
                </DialogDescription>
              </DialogHeader>

              <TabsList variant="pill" className="mt-3 grid w-full grid-cols-2">
                <TabsTrigger value="note">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{t("tab_approval_note")}</span>
                </TabsTrigger>
                <TabsTrigger value="geofence">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{t("tab_geofence")}</span>
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Scrollable Body */}
            <div className="min-w-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-4">
              {/* Tab 1: Default Approval Note */}
              <TabsContent value="note" className="mt-0 space-y-3.5">
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold text-slate-900">
                    {t("default_approval_note")}
                  </Label>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {t("default_approval_note_desc")}
                  </p>
                  <Textarea
                    rows={4}
                    placeholder={t("default_approval_note_placeholder")}
                    value={defaultNoteForm}
                    onChange={(e) => setDefaultNoteForm(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="pillSecondary"
                    size="sm"
                    onClick={() => setDefaultNoteForm(DEFAULT_NOTES.en)}
                  >
                    {t("template_en")}
                  </Button>
                  <Button
                    type="button"
                    variant="pillSecondary"
                    size="sm"
                    className="font-arabic"
                    onClick={() => setDefaultNoteForm(DEFAULT_NOTES.ar)}
                  >
                    {t("template_ar")}
                  </Button>
                </div>
              </TabsContent>

              {/* Tab 2: Geofencing Settings */}
              <TabsContent value="geofence" className="mt-0 space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-slate-50 p-3.5">
                  <div>
                    <Label className="text-sm font-medium">{t("geofence_enabled")}</Label>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {t("geofence_switch_desc")}
                    </p>
                  </div>
                  <Switch
                    checked={geofenceForm.enabled}
                    onCheckedChange={(v) => setGeofenceForm({ ...geofenceForm, enabled: v })}
                  />
                </div>

                <div
                  className={
                    geofenceForm.enabled
                      ? "space-y-4"
                      : "pointer-events-none space-y-4 opacity-50"
                  }
                >
                  {/* Interactive Leaflet Map */}
                  <div className="space-y-1.5">
                    <div className="relative z-0 isolate h-[240px] sm:h-[280px] w-full overflow-hidden rounded-2xl border border-border-subtle">
                      <MapPicker
                        className="h-full rounded-none"
                        point={mapPoint}
                        radius={clampedRadius}
                        interactive={geofenceForm.enabled}
                        onChange={handleMapPointChange}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {t("perm_geofence_map_hint")}
                    </p>
                  </div>

                  {/* Dormitory Location Name */}
                  <div className="space-y-1.5">
                    <Label>{t("dorm_location_name")}</Label>
                    <Input
                      dir="auto"
                      value={geofenceForm.name}
                      onChange={(e) => setGeofenceForm({ ...geofenceForm, name: e.target.value })}
                    />
                  </div>

                  {/* Manual Coordinates (Two-Way Sync with Map) */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>{t("latitude")}</Label>
                      <Input
                        inputMode="decimal"
                        dir="ltr"
                        className="text-start font-mono tabular-nums"
                        value={latDraft ?? String(geofenceForm.latitude)}
                        onChange={(e) => handleLatInputChange(e.target.value)}
                        onBlur={() => setLatDraft(null)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>{t("longitude")}</Label>
                      <Input
                        inputMode="decimal"
                        dir="ltr"
                        className="text-start font-mono tabular-nums"
                        value={lngDraft ?? String(geofenceForm.longitude)}
                        onChange={(e) => handleLngInputChange(e.target.value)}
                        onBlur={() => setLngDraft(null)}
                      />
                    </div>
                  </div>

                  {/* Current Location GPS Capture */}
                  <Button
                    type="button"
                    variant="pillSecondary"
                    disabled={locatingGps || !geofenceForm.enabled}
                    className="w-full gap-2"
                    onClick={handleUseCurrentLocation}
                  >
                    {locatingGps ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5 text-primary" />
                    )}
                    <span>{locatingGps ? t("acquiring_gps") : t("use_current_location")}</span>
                  </Button>

                  {/* Radius (Range Slider + Numeric Input) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>{t("radius_meters")}</Label>
                      <span dir="ltr" className="text-xs font-semibold text-primary tabular-nums">
                        {clampedRadius} m
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={50}
                        max={2000}
                        step={10}
                        value={Math.min(2000, clampedRadius)}
                        onChange={(e) => handleRadiusSliderChange(e.target.value)}
                        aria-label={t("radius_meters")}
                        className="flex-1 cursor-pointer accent-primary"
                      />
                      <Input
                        type="number"
                        min={50}
                        max={5000}
                        dir="ltr"
                        className="w-24 text-start tabular-nums"
                        value={radiusDraft ?? String(geofenceForm.radius_meters)}
                        onChange={(e) => handleRadiusInputChange(e.target.value)}
                        onBlur={handleRadiusInputBlur}
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border-subtle bg-slate-50/60 px-5 py-3.5 sm:px-6 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSettings}
                  onClick={() => setOpenAdminSettings(false)}
                  className="w-full sm:w-auto"
                >
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={savingSettings} className="w-full sm:w-auto">
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{t("perm_saving")}</span>
                    </>
                  ) : (
                    t("save_changes")
                  )}
                </Button>
              </DialogFooter>
            </div>
          </Tabs>
        </form>
      </DialogContent>
    </Dialog>
  );
}
