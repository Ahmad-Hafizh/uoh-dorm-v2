"use client";

import { useEffect, useState } from "react";
import { MapPicker, type LatLng } from "./MapPicker";
import { FormSheet, RadiusControl } from "./FormPrimitives";
import { locate } from "@/lib/forms/location";
import { MAX_RADIUS, MIN_RADIUS } from "@/lib/forms/geo";
import { useI18n } from "@/context/I18nContext";
import { Switch } from "@/components/ui/switch";
import { Bookmark, Crosshair, Keyboard, Loader2, Map as MapIcon, X } from "lucide-react";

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
 * Full-screen interactive map + bottom sheet (side panel on desktop) matching UOH Form:
 * Input coordinates, Choose from map, Use my location, or pick a saved place.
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
  const { t, lang } = useI18n();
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
  const [places, setPlaces] = useState<Place[]>([]);

  useEffect(() => {
    setPlaces(loadPlaces());
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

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
        setError(lang === "ar" ? "إحداثيات غير صالحة" : "Enter valid latitude and longitude");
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
        ? lang === "ar"
          ? "اختر من الخريطة"
          : "Choose from map"
        : step === "coords"
          ? lang === "ar"
            ? "أدخل الإحداثيات المطلوبة"
            : "Input your desired coordinates"
          : step === "confirm"
            ? source === "gps"
              ? lang === "ar"
                ? "موقعك الحالي"
                : "Your Location"
              : lang === "ar"
                ? "تعيين هذه النقطة كموقع للنموذج؟"
                : "Set this point to be form location?"
            : lang === "ar"
              ? "تحديد الموقع"
              : "Set location";

  return (
    <div className="fixed inset-0 z-[2000] bg-[#f7f7f7]" role="presentation">
      <div
        className="absolute inset-x-0 top-0 transition-[bottom] duration-200 lg:!bottom-0 lg:start-[400px]"
        style={{
          bottom:
            step === "map"
              ? "min(190px,28dvh)"
              : step === "menu" || step === "gps"
                ? "min(270px,38dvh)"
                : "min(440px,58dvh)",
        }}
      >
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

      <button
        type="button"
        onClick={onClose}
        aria-label={t("cancel")}
        className="absolute end-4 top-4 z-[2200] h-11 w-11 rounded-full bg-white text-[#242427] shadow-[0_2px_8px_rgba(0,0,0,.22)] grid place-items-center hover:bg-slate-50"
      >
        <X className="h-5 w-5" />
      </button>

      <FormSheet backdrop={false} labelledBy="loc-sheet-title" onClose={step === "menu" ? onClose : back}>
        <h2 id="loc-sheet-title" className="text-lg font-semibold text-[#242427] mb-4">
          {heading}
        </h2>

        {error && (
          <div className="mb-4 rounded-xl bg-[#fff6e5] px-4 py-3 text-xs text-[#7a4b00]">{error}</div>
        )}

        {step === "gps" && (
          <div className="py-10 flex flex-col items-center gap-3 text-sm text-[#77777f]">
            <Loader2 className="h-7 w-7 animate-spin text-[#0864fc]" />
            <span>{t("acquiring_gps")}</span>
          </div>
        )}

        {step === "map" && (
          <div className="grid gap-3">
            <div className="flex items-start gap-3 rounded-xl bg-[#f7f7f7] px-4 py-3.5 text-sm text-[#242427]">
              <MapIcon className="h-4 w-4 text-[#0864fc] mt-0.5 shrink-0" />
              <span>{t("form_pick_location")}</span>
            </div>
            <button
              type="button"
              onClick={back}
              className="min-h-12 w-full rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5"
            >
              {t("cancel")}
            </button>
          </div>
        )}

        {step === "menu" && (
          <div className="grid gap-3">
            {places.length > 0 && (
              <div className="grid gap-2 mb-1">
                <span className="text-xs font-semibold text-[#737373]">
                  {lang === "ar" ? "الأماكن المحفوظة" : "Saved places"}
                </span>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {places.map((p) => (
                    <span key={p.name} className="inline-flex shrink-0 items-center rounded-full bg-[#f7f7f7]">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#242427] hover:text-[#0864fc]"
                        onClick={() => {
                          setRadius(p.radius);
                          confirmAt({ latitude: p.latitude, longitude: p.longitude }, "saved");
                        }}
                      >
                        <Bookmark className="h-3.5 w-3.5 text-[#0864fc]" />
                        {p.name}
                      </button>
                      <button
                        type="button"
                        aria-label="Remove"
                        className="pe-2.5 text-[#77777f] hover:text-destructive"
                        onClick={() => {
                          const next = places.filter((x) => x.name !== p.name);
                          setPlaces(next);
                          storePlaces(next);
                        }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={startCoords}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5"
            >
              <Keyboard className="h-4 w-4" />
              {lang === "ar" ? "إدخال الإحداثيات" : "Input coordinates"}
            </button>
            <button
              type="button"
              onClick={() => setStep("map")}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5"
            >
              <MapIcon className="h-4 w-4" />
              {lang === "ar" ? "الاختيار من الخريطة" : "Choose from map"}
            </button>
            <button
              type="button"
              onClick={useGps}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] text-[15px] font-semibold text-white hover:bg-[#0864fc]/90"
            >
              <Crosshair className="h-4 w-4" />
              {t("use_current_location")}
            </button>
          </div>
        )}

        {(step === "confirm" || step === "coords") && (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-xs font-semibold text-[#737373]">
                {t("latitude")}
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={lat}
                  readOnly={step !== "coords"}
                  autoFocus={step === "coords"}
                  onChange={(e) => {
                    setLat(e.target.value);
                    setError(null);
                  }}
                  className="min-h-11 rounded-xl bg-[#f7f7f7] px-3.5 text-sm font-medium tabular-nums text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-semibold text-[#737373]">
                {t("longitude")}
                <input
                  inputMode="decimal"
                  dir="ltr"
                  value={lng}
                  readOnly={step !== "coords"}
                  onChange={(e) => {
                    setLng(e.target.value);
                    setError(null);
                  }}
                  className="min-h-11 rounded-xl bg-[#f7f7f7] px-3.5 text-sm font-medium tabular-nums text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none"
                />
              </label>
            </div>

            {source === "gps" && accuracy !== null && (
              <p className={`text-xs ${accuracy > 25 ? "text-[#a35b00]" : "text-[#77777f]"}`}>
                ±{accuracy} m
              </p>
            )}

            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-[#737373]">{t("radius_meters")}</span>
              <RadiusControl value={radius} onChange={setRadius} />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#737373]">
                {lang === "ar" ? "حفظ هذا المكان؟" : "Save it?"}
              </span>
              <Switch checked={savePlace} onCheckedChange={setSavePlace} />
            </div>

            {savePlace && (
              <input
                placeholder={lang === "ar" ? "اسم المكان (مثال: المسجد، القاعة الرئيسية)" : "Location name (e.g. Main Hall)"}
                maxLength={60}
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                className="min-h-11 rounded-xl bg-[#f7f7f7] px-3.5 text-sm text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none"
              />
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={back}
                className="min-h-12 rounded-xl border-2 border-[#003b9e] bg-transparent px-3 text-sm font-semibold text-[#003b9e] hover:bg-[#003b9e]/5"
              >
                {lang === "ar" ? "اختر موقعاً آخر" : "No, choose another"}
              </button>
              <button
                type="button"
                onClick={finish}
                disabled={savePlace && !placeName.trim()}
                className="min-h-12 rounded-xl bg-[#0864fc] px-3 text-sm font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {lang === "ar" ? "نعم، حفظ" : "Yes"}
              </button>
            </div>
          </div>
        )}
      </FormSheet>
    </div>
  );
}
