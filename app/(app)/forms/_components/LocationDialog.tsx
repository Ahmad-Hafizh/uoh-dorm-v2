"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { LatLng } from "@/components/shared/MapPicker";
import { Skeleton } from "@/components/ui/skeleton";
import { RadiusControl } from "./FormPrimitives";

const MapPicker = dynamic(
  () => import("@/components/shared/MapPicker").then((m) => m.MapPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-full w-full rounded-none" />,
  },
);
import { locate } from "@/lib/forms/location";
import { MAX_RADIUS, MIN_RADIUS } from "@/lib/forms/geo";
import { useI18n } from "@/context/I18nContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AlertTriangle, Bookmark, Crosshair, Keyboard, Loader2, Map as MapIcon, X } from "lucide-react";

type Place = LatLng & { name: string; radius: number };
const PLACES_KEY = "uoh-dorm:form-places";

function loadPlaces(): Place[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PLACES_KEY) || "[]");
    return Array.isArray(raw)
      ? raw.filter((p) => p && typeof p.name === "string" && Number.isFinite(p.latitude))
      : [];
  } catch {
    return [];
  }
}

function storePlaces(places: Place[]) {
  try {
    localStorage.setItem(PLACES_KEY, JSON.stringify(places.slice(0, 20)));
  } catch {}
}

type Step = "menu" | "map" | "gps" | "coords" | "confirm";
const validLat = (n: number) => Number.isFinite(n) && Math.abs(n) <= 90;
const validLng = (n: number) => Number.isFinite(n) && Math.abs(n) <= 180;
const round = (n: number) => Number(n.toFixed(7));

/**
 * Interactive Radix Dialog with Leaflet map picker:
 * Input coordinates, Choose from map, Use current GPS location, or pick a saved place.
 */
export function LocationDialog({
  start = "menu",
  initial,
  radius: initialRadius,
  onConfirm,
  onClose,
}: {
  start?: "menu" | "map";
  initial: LatLng | null;
  radius: number;
  onConfirm: (p: LatLng, radius: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>(start);
  const [source, setSource] = useState<"map" | "gps" | "coords" | "saved">("map");
  const [pending, setPending] = useState<LatLng | null>(null);
  const [radius, setRadius] = useState(initialRadius);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [savePlace, setSavePlace] = useState(false);
  const [placeName, setPlaceName] = useState("");
  const [places, setPlaces] = useState<Place[]>(() => loadPlaces());

  const back = () => {
    setError(null);
    setPending(null);
    setAccuracy(null);
    setStep("menu");
  };

  function confirmAt(p: LatLng, from: typeof source) {
    setPending(p);
    setSource(from);
    setLat(String(p.latitude));
    setLng(String(p.longitude));
    setError(null);
    if (from !== "coords") setStep("confirm");
  }

  async function useGps() {
    setStep("gps");
    setError(null);
    try {
      const p = await locate();
      setAccuracy(Math.round(p.accuracy));
      confirmAt({ latitude: round(p.latitude), longitude: round(p.longitude) }, "gps");
    } catch (e) {
      setError((e as { code?: number }).code === 1 ? t("form_denied_desc") : t("form_gps_error_desc"));
      setStep("menu");
    }
  }

  function startCoords() {
    const p = pending ?? initial;
    setLat(p ? String(p.latitude) : "");
    setLng(p ? String(p.longitude) : "");
    setPending(p);
    setSource("coords");
    setError(null);
    setStep("coords");
  }

  function finish() {
    let p = pending;
    if (step === "coords") {
      const la = Number(lat);
      const lo = Number(lng);
      if (lat.trim() === "" || lng.trim() === "" || !validLat(la) || !validLng(lo)) {
        setError(t("form_loc_invalid_coords"));
        return;
      }
      p = { latitude: round(la), longitude: round(lo) };
    }
    if (!p) return;
    const r = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, radius));
    if (savePlace && placeName.trim()) {
      const next = [
        { ...p, radius: r, name: placeName.trim().slice(0, 60) },
        ...places.filter((x) => x.name !== placeName.trim()),
      ];
      storePlaces(next);
    }
    onConfirm(p, r);
  }

  const typed =
    step === "coords" && lat.trim() && lng.trim() && validLat(Number(lat)) && validLng(Number(lng))
      ? { latitude: Number(lat), longitude: Number(lng) }
      : null;

  const heading =
    step === "gps"
      ? t("acquiring_gps")
      : step === "map"
        ? t("form_loc_choose_map")
        : step === "coords"
          ? t("form_loc_input_coords_title")
          : step === "confirm"
            ? source === "gps"
              ? t("form_loc_your_location")
              : t("form_loc_confirm_point")
            : t("form_loc_set_title");

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-2xl rounded-card p-4 sm:p-6">
        <DialogHeader className="pe-8">
          <DialogTitle className="text-slate-900">{heading}</DialogTitle>
          <DialogDescription>{t("form_loc_set_desc")}</DialogDescription>
        </DialogHeader>

        {/* Isolated Leaflet container with explicit height so panes stay contained */}
        <div className="relative z-0 isolate h-[280px] sm:h-[340px] w-full overflow-hidden rounded-xl border border-border-subtle">
          <MapPicker
            className="h-full rounded-none"
            point={typed ?? pending ?? initial}
            radius={radius}
            onChange={(p) => {
              if (step === "coords") {
                setLat(String(p.latitude));
                setLng(String(p.longitude));
                setPending(p);
              } else if (step !== "gps") {
                setAccuracy(null);
                confirmAt(p, "map");
              }
            }}
          />
        </div>

        {error && (
          <Alert variant="warning" size="slim">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {step === "gps" && (
          <div className="flex flex-col items-center gap-3 py-6 text-sm text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span>{t("acquiring_gps")}</span>
          </div>
        )}

        {step === "map" && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-slate-50/80 px-4 py-3 text-sm text-slate-700">
              <MapIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{t("form_pick_location")}</span>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="pillSecondary"
                onClick={back}
                className="w-full sm:w-auto"
              >
                {t("cancel")}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "menu" && (
          <div className="space-y-3">
            {places.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t("form_loc_saved_places")}
                </span>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {places.map((p) => (
                    <span
                      key={p.name}
                      className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 ps-1 pe-1"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        shape="pill"
                        className="h-8 gap-1.5 px-2.5 text-xs font-medium text-slate-700 hover:bg-transparent hover:text-primary"
                        onClick={() => {
                          setRadius(p.radius);
                          confirmAt({ latitude: p.latitude, longitude: p.longitude }, "saved");
                        }}
                      >
                        <Bookmark className="h-3.5 w-3.5 text-primary" />
                        <span>{p.name}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        shape="pill"
                        aria-label={t("remove")}
                        className="h-7 w-7 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        onClick={() => {
                          const next = places.filter((x) => x.name !== p.name);
                          setPlaces(next);
                          storePlaces(next);
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Button
                type="button"
                variant="pillSecondary"
                onClick={startCoords}
                className="w-full gap-1.5"
              >
                <Keyboard className="h-4 w-4" />
                <span>{t("form_loc_input_coords")}</span>
              </Button>
              <Button
                type="button"
                variant="pillSecondary"
                onClick={() => setStep("map")}
                className="w-full gap-1.5"
              >
                <MapIcon className="h-4 w-4" />
                <span>{t("form_loc_choose_map")}</span>
              </Button>
              <Button
                type="button"
                variant="pillPrimary"
                onClick={useGps}
                className="w-full gap-1.5"
              >
                <Crosshair className="h-4 w-4" />
                <span>{t("use_current_location")}</span>
              </Button>
            </div>
          </div>
        )}

        {(step === "confirm" || step === "coords") && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loc-lat" className="text-xs font-semibold text-slate-600">
                  {t("latitude")}
                </Label>
                <Input
                  id="loc-lat"
                  inputMode="decimal"
                  dir="ltr"
                  value={lat}
                  readOnly={step !== "coords"}
                  autoFocus={step === "coords"}
                  onChange={(e) => {
                    setLat(e.target.value);
                    setError(null);
                  }}
                  className="bg-white text-start font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-lng" className="text-xs font-semibold text-slate-600">
                  {t("longitude")}
                </Label>
                <Input
                  id="loc-lng"
                  inputMode="decimal"
                  dir="ltr"
                  value={lng}
                  readOnly={step !== "coords"}
                  onChange={(e) => {
                    setLng(e.target.value);
                    setError(null);
                  }}
                  className="bg-white text-start font-mono tabular-nums"
                />
              </div>
            </div>

            {source === "gps" && accuracy !== null && (
              <p
                dir="ltr"
                className={`text-xs font-medium tabular-nums ${
                  accuracy > 25 ? "text-amber-700" : "text-slate-500"
                }`}
              >
                ±{accuracy} {t("form_meter_unit")}
              </p>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-600">{t("radius_meters")}</span>
              <RadiusControl value={radius} onChange={setRadius} />
            </div>

            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="loc-save-place" className="text-xs font-semibold text-slate-600">
                {t("form_loc_save_place")}
              </Label>
              <Switch id="loc-save-place" checked={savePlace} onCheckedChange={setSavePlace} />
            </div>

            {savePlace && (
              <Input
                placeholder={t("form_loc_place_placeholder")}
                maxLength={60}
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                className="bg-white"
              />
            )}

            <DialogFooter className="border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="pillSecondary"
                onClick={back}
                className="w-full sm:w-auto"
              >
                {t("form_loc_choose_another")}
              </Button>
              <Button
                type="button"
                variant="pillPrimary"
                onClick={finish}
                disabled={savePlace && !placeName.trim()}
                className="w-full sm:w-auto"
              >
                {t("form_loc_confirm_save")}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
