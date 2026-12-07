"use client";

import { useState } from "react";
import {
  Building2,
  Calendar,
  CloudLightning,
  Download,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { ALL_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  ALT_RETURN_WAVES,
  DEFAULT_RETURN_WAVES,
  formatWavesCsv,
  type TransportBucketMode,
  type TransportMode,
} from "@/lib/schedule/analytics-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { cn } from "@/lib/utils";
import { DAY_LABEL_KEYS } from "../../schedule/_lib/utils";
import type { TransportPageState } from "../_lib/useTransportPage";

interface TransportHeaderToolbarProps {
  state: TransportPageState;
}

export function TransportHeaderToolbar({ state }: TransportHeaderToolbarProps) {
  const { t, lang, dir, analytics, terms, fleetSettings } = state;
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [wavesDraft, setWavesDraft] = useState(() => formatWavesCsv(fleetSettings.waves));
  const [capsDraft, setCapsDraft] = useState(() => fleetSettings.busCapacities.join(", "));

  const handleOpenSettings = (nextOpen: boolean) => {
    if (nextOpen) {
      setWavesDraft(formatWavesCsv(fleetSettings.waves));
      setCapsDraft(fleetSettings.busCapacities.join(", "));
    }
    setPopoverOpen(nextOpen);
  };

  const handleApplySettings = () => {
    if (state.updateFleetSettings(wavesDraft, capsDraft)) {
      setPopoverOpen(false);
    }
  };

  const activeTermId = state.selectedTermId || analytics?.term?.id || "";

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("transport_and_schedules")}
        subtitle={t("trans_page_subtitle")}
        meta={
          state.mode === "DATE" ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80"
              data-testid="transport-permissions-active-badge"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t("trans_permissions_integrated_badge")}</span>
            </span>
          ) : null
        }
        actions={
          <>
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => state.setTab("overrides")}
              className="gap-1.5 border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/80"
              data-testid="transport-campus-suspension-quick-btn"
            >
              <CloudLightning className="h-3.5 w-3.5 text-amber-600" />
              <span>{t("trans_ov_quick_btn")}</span>
            </Button>

            <Popover open={popoverOpen} onOpenChange={handleOpenSettings}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="pillSecondary"
                  className="gap-1.5"
                  data-testid="transport-fleet-settings-btn"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t("trans_fleet_settings")}</span>
                  {state.isWhatIfActive && (
                    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {t("trans_what_if_active_badge")}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-shell space-y-4"
              >
                <div className="space-y-1 text-start">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t("trans_fleet_settings_title")}
                  </h3>
                  <p className="text-xs text-slate-500">{t("trans_fleet_settings_desc")}</p>
                </div>

                <div className="space-y-2 text-start">
                  <Label className="text-xs font-semibold text-slate-700">
                    {t("trans_wave_presets")}
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="pillSecondary"
                      onClick={() => setWavesDraft(formatWavesCsv(DEFAULT_RETURN_WAVES))}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      12:00 / 13:00 / 14:00 / 15:00
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="pillSecondary"
                      onClick={() => setWavesDraft(formatWavesCsv(ALT_RETURN_WAVES))}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      12:00 / 13:00 / 15:00
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5 text-start">
                  <Label htmlFor="trans-waves-input" className="text-xs">
                    {t("trans_return_waves_label")}
                  </Label>
                  <Input
                    id="trans-waves-input"
                    dir="ltr"
                    value={wavesDraft}
                    onChange={(e) => setWavesDraft(e.target.value)}
                    placeholder="12:00, 13:00, 14:00, 15:00"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5 text-start">
                  <Label htmlFor="trans-caps-input" className="text-xs">
                    {t("trans_bus_capacities_label")}
                  </Label>
                  <Input
                    id="trans-caps-input"
                    dir="ltr"
                    value={capsDraft}
                    onChange={(e) => setCapsDraft(e.target.value)}
                    placeholder="55, 45, 30"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      state.resetFleetSettings();
                      setPopoverOpen(false);
                    }}
                    className="gap-1 text-xs text-slate-600"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t("trans_reset_saved_fleet")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="pillPrimary"
                    onClick={handleApplySettings}
                  >
                    {t("save")}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              variant="pillPrimary"
              onClick={state.handleExportExcel}
              disabled={!analytics?.term}
              className="gap-1.5"
              data-testid="transport-export-excel-btn"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t("trans_export_excel")}</span>
            </Button>

            <Button
              type="button"
              variant="pillSecondary"
              size="icon"
              shape="pill"
              onClick={() => void state.reload()}
              title={t("dash_refresh")}
              aria-label={t("dash_refresh")}
              className="text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${state.refreshing ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        {/* Academic Term Selector */}
        {terms.length > 0 && (
          <Select
            dir={dir}
            value={activeTermId || terms[0].id}
            onValueChange={(v) => state.setSelectedTermId(v)}
          >
            <SelectTrigger
              className="w-full sm:w-[200px] rounded-full bg-white border-slate-200 shadow-control text-xs font-semibold"
              data-testid="transport-term-select"
            >
              <SelectValue placeholder={t("trans_select_term")} />
            </SelectTrigger>
            <SelectContent>
              {terms.map((term) => (
                <SelectItem key={term.id} value={term.id}>
                  <span>{lang === "ar" ? term.nameAr : term.nameEn}</span>
                  {term.isActive && (
                    <span className="ms-1.5 text-[10px] font-semibold text-primary">
                      ({t("active")})
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Mode Toggle: Weekly Pattern vs Specific Date */}
        <div className="inline-flex w-full sm:w-auto items-center rounded-full bg-slate-100 p-1">
          {(["WEEKLY", "DATE"] as TransportMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => state.setMode(m)}
              className={cn(
                "flex-1 sm:flex-initial h-8 rounded-full px-3 text-xs font-medium transition-all",
                state.mode === m
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
              data-testid={`transport-mode-${m.toLowerCase()}`}
            >
              {m === "WEEKLY" ? t("trans_mode_weekly") : t("trans_mode_date")}
            </button>
          ))}
        </div>

        {/* Day Selector (WEEKLY) or Date Picker (DATE) */}
        {state.mode === "WEEKLY" ? (
          <Select
            dir={dir}
            value={state.day}
            onValueChange={(v) => state.setDay(v as ScheduleDayOfWeek)}
          >
            <SelectTrigger
              className="w-full sm:w-[155px] rounded-full bg-white border-slate-200 shadow-control text-xs font-medium"
              data-testid="transport-day-select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_DAYS.map((d) => (
                <SelectItem key={d} value={d}>
                  {t(DAY_LABEL_KEYS[d].full)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <div className="relative w-full sm:w-[175px]">
            <Calendar className="pointer-events-none absolute top-1/2 start-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              type="date"
              dir="ltr"
              value={state.date}
              onChange={(e) => {
                if (e.target.value) state.setDate(e.target.value);
              }}
              className="h-9 rounded-full bg-white border-slate-200 ps-9 text-xs font-medium shadow-control tabular-nums"
              data-testid="transport-date-input"
            />
          </div>
        )}

        {/* Zone Filter (DB TransportZones) */}
        {(analytics?.availableZones?.length ?? 0) > 0 && (
          <Select
            dir={dir}
            value={state.zoneId || "__all__"}
            onValueChange={(v) => state.setZoneId(v === "__all__" ? "" : v)}
          >
            <SelectTrigger
              className="w-full sm:w-[210px] rounded-full bg-white border-slate-200 shadow-control text-xs font-medium"
              data-testid="transport-zone-select"
            >
              <MapPin className="me-1.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
              <SelectValue placeholder={t("trans_all_zones")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t("trans_all_zones")}</SelectItem>
              {(analytics?.availableZones ?? []).map((z) => (
                <SelectItem key={z.id} value={z.id}>
                  {lang === "ar" ? z.nameAr : z.nameEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Building Filter */}
        <Select
          dir={dir}
          value={state.building || "__all__"}
          onValueChange={(v) => state.setBuilding(v === "__all__" ? "" : v)}
        >
          <SelectTrigger
            className="w-full sm:w-[180px] rounded-full bg-white border-slate-200 shadow-control text-xs font-medium"
            data-testid="transport-building-select"
          >
            <Building2 className="me-1.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
            <SelectValue placeholder={t("trans_all_buildings")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t("trans_all_buildings")}</SelectItem>
            {(analytics?.availableBuildings ?? []).map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Bucket Mode Switch: Bus Waves vs 30-Min Slots */}
        <div className="inline-flex w-full sm:w-auto items-center rounded-full bg-slate-100 p-1 sm:ms-auto">
          {(["WAVE", "EXACT_30M"] as TransportBucketMode[]).map((bm) => (
            <button
              key={bm}
              type="button"
              onClick={() => state.setBucketMode(bm)}
              className={cn(
                "flex-1 sm:flex-initial h-8 rounded-full px-3 text-xs font-medium transition-all",
                state.bucketMode === bm
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
              data-testid={`transport-bucket-${bm.toLowerCase()}`}
            >
              {bm === "WAVE" ? t("trans_bucket_waves") : t("trans_bucket_30m")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
