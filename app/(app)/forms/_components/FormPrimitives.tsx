"use client";

import { MIN_RADIUS, MAX_RADIUS } from "@/lib/forms/geo";
import { useI18n } from "@/context/I18nContext";
import { Input } from "@/components/ui/input";

// Logarithmic scale so small radii (10–100m) get finer precision.
const toSlider = (r: number) =>
  Math.round(
    (Math.log(Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, r)) / MIN_RADIUS) /
      Math.log(MAX_RADIUS / MIN_RADIUS)) *
      1000,
  );

const fromSlider = (v: number) => {
  const r = MIN_RADIUS * (MAX_RADIUS / MIN_RADIUS) ** (v / 1000);
  return r < 100 ? Math.round(r) : Math.round(r / 5) * 5;
};

/** Logarithmic radius slider + direct numeric meter input aligned to v2 tokens. */
export function RadiusControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (meters: number) => void;
}) {
  const { t } = useI18n();
  const readout = t("form_meters_unit").replace("{value}", String(value));

  return (
    <div className="grid gap-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums text-slate-900">{readout}</span>
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            dir="ltr"
            min={MIN_RADIUS}
            max={MAX_RADIUS}
            step={5}
            aria-label={t("radius_meters")}
            value={value}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isFinite(next)) {
                onChange(Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, Math.round(next))));
              }
            }}
            className="w-24 bg-white text-start tabular-nums"
          />
          <span className="text-xs font-medium text-slate-500">{t("form_meter_unit")}</span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs tabular-nums text-slate-500" dir="ltr">
        <span className="shrink-0">{MIN_RADIUS} m</span>
        <Input
          type="range"
          min={0}
          max={1000}
          step={1}
          aria-label={t("radius_meters")}
          value={toSlider(value)}
          onChange={(e) => onChange(fromSlider(Number(e.target.value)))}
          className="h-2 min-h-0 sm:h-2 flex-1 cursor-pointer border-0 bg-transparent p-0 shadow-none accent-primary focus-visible:ring-0"
        />
        <span className="shrink-0">{MAX_RADIUS} m</span>
      </div>
    </div>
  );
}
