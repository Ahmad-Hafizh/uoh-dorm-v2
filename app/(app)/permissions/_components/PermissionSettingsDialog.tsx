"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Navigation, MapPin, Sliders, FileText } from "lucide-react";
import { DEFAULT_NOTES } from "../_lib/constants";
import { PermissionsPageState } from "../_lib/usePermissionsPage";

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
    handleCaptureAdminLocation,
    savingSettings,
  } = state;
  return (
    <Dialog open={openAdminSettings} onOpenChange={setOpenAdminSettings}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-emerald-600 mb-1">
            <Sliders className="h-5 w-5" />
            <DialogTitle>{t("permission_settings")}</DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground">{t("permission_settings_desc")}</p>
        </DialogHeader>

        <form onSubmit={handleSaveAdminSettings} className="space-y-4 pt-1">
          <Tabs defaultValue="note" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="note" className="gap-1.5 text-xs">
                <FileText className="h-3.5 w-3.5" />
                {t("tab_approval_note")}
              </TabsTrigger>
              <TabsTrigger value="geofence" className="gap-1.5 text-xs">
                <MapPin className="h-3.5 w-3.5" />
                {t("tab_geofence")}
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Default Approval Note */}
            <TabsContent value="note" className="space-y-3.5 pt-3">
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-slate-900">
                  {t("default_approval_note")}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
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
                  variant="outline"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => setDefaultNoteForm(DEFAULT_NOTES.en)}
                >
                  {t("template_en")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-7 font-arabic"
                  onClick={() => setDefaultNoteForm(DEFAULT_NOTES.ar)}
                >
                  {t("template_ar")}
                </Button>
              </div>
            </TabsContent>

            {/* Tab 2: Geofencing Settings */}
            <TabsContent value="geofence" className="space-y-4 pt-3">
              <div className="flex items-center justify-between rounded-lg border p-3 bg-slate-50">
                <div>
                  <Label className="text-sm font-medium">{t("geofence_enabled")}</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t("geofence_switch_desc")}
                  </p>
                </div>
                <Switch
                  checked={geofenceForm.enabled}
                  onCheckedChange={(v) => setGeofenceForm({ ...geofenceForm, enabled: v })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t("dorm_location_name")}</Label>
                <Input
                  value={geofenceForm.name}
                  onChange={(e) => setGeofenceForm({ ...geofenceForm, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{t("latitude")}</Label>
                  <Input
                    type="number"
                    step="any"
                    value={geofenceForm.latitude}
                    onChange={(e) =>
                      setGeofenceForm({
                        ...geofenceForm,
                        latitude: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("longitude")}</Label>
                  <Input
                    type="number"
                    step="any"
                    value={geofenceForm.longitude}
                    onChange={(e) =>
                      setGeofenceForm({
                        ...geofenceForm,
                        longitude: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>{t("radius_meters")}</Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {geofenceForm.radius_meters} m
                  </span>
                </div>
                <Input
                  type="number"
                  min="50"
                  max="5000"
                  value={geofenceForm.radius_meters}
                  onChange={(e) =>
                    setGeofenceForm({
                      ...geofenceForm,
                      radius_meters: parseInt(e.target.value) || 500,
                    })
                  }
                />
              </div>

              <Button
                type="button"
                variant="secondary"
                className="w-full gap-2 text-xs"
                onClick={handleCaptureAdminLocation}
              >
                <Navigation className="h-3.5 w-3.5" />
                {t("use_current_location")}
              </Button>
            </TabsContent>
          </Tabs>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setOpenAdminSettings(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={savingSettings}>
              {savingSettings ? "Saving..." : t("save_changes")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
