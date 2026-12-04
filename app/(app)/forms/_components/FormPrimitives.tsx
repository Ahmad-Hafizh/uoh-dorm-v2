"use client";

import { useEffect, useRef } from "react";
import { MIN_RADIUS, MAX_RADIUS } from "@/lib/forms/geo";
import type { FormLifecycleStatus } from "@/lib/forms/schedule";
import { useI18n } from "@/context/I18nContext";

/** Outlined status chip matching UOH Form Figma design. */
export function FormStatusBadge({ status }: { status: FormLifecycleStatus }) {
  const { t } = useI18n();
  const tone: Record<FormLifecycleStatus, string> = {
    draft: "border-[#eedb70] bg-[#fffbe2] text-[#9a8410]",
    published: "border-[#91d8b0] bg-[#edfff4] text-[#2b8a56]",
    scheduled: "border-[#93c5fd] bg-[#eff6ff] text-[#1d4ed8]",
    closed: "border-[#f3b4b8] bg-[#fff0f0] text-[#c4434f]",
  };
  const label: Record<FormLifecycleStatus, string> = {
    draft: t("form_draft"),
    published: t("form_published"),
    scheduled: t("form_scheduled"),
    closed: t("form_closed"),
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tone[status]}`}
    >
      {label[status]}
    </span>
  );
}

// Logarithmic scale so small radii (10–100m) get finer precision.
const toSlider = (r: number) =>
  Math.round((Math.log(Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, r)) / MIN_RADIUS) / Math.log(MAX_RADIUS / MIN_RADIUS)) * 1000);

const fromSlider = (v: number) => {
  const r = MIN_RADIUS * (MAX_RADIUS / MIN_RADIUS) ** (v / 1000);
  return r < 100 ? Math.round(r) : Math.round(r / 5) * 5;
};

/** "50 meters" readout over a logarithmic slider with blue thumb. */
export function RadiusControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (meters: number) => void;
}) {
  const { lang } = useI18n();
  const pct = toSlider(value) / 10;
  const readout = lang === "ar" ? `${value} متر` : `${value} meters`;

  return (
    <div className="grid gap-2.5 rounded-xl bg-[#f7f7f7] px-4 py-3.5">
      <span className="text-center text-sm font-semibold tabular-nums text-[#242427]">
        {readout}
      </span>
      <div className="flex items-center gap-3 text-xs tabular-nums text-[#77777f]" dir="ltr">
        <span className="shrink-0">{MIN_RADIUS} m</span>
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={toSlider(value)}
          onChange={(e) => onChange(fromSlider(Number(e.target.value)))}
          style={{
            background: `linear-gradient(to right, #0864fc ${pct}%, #dfe3ea ${pct}%)`,
          }}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full border-0 p-0 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[5px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#0864fc] [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[6px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#0864fc] [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(0,0,0,.3)]"
        />
        <span className="shrink-0">{MAX_RADIUS} m</span>
      </div>
    </div>
  );
}

/** Bottom sheet on mobile (and side panel on desktop when backdrop=false). */
export function FormSheet({
  onClose,
  labelledBy,
  children,
  backdrop = true,
}: {
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
  backdrop?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    if (backdrop) document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [backdrop]);

  const panel = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={backdrop || undefined}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      className={
        "pointer-events-auto mx-auto max-h-[88dvh] w-full max-w-[540px] overflow-y-auto rounded-t-[24px] bg-white px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_20px_rgba(0,0,0,.16)] outline-none animate-[sheet-up_.22s_cubic-bezier(.2,.8,.2,1)] " +
        (backdrop
          ? ""
          : "lg:h-full lg:max-h-none lg:max-w-none lg:animate-none lg:rounded-none lg:px-7 lg:pt-7 lg:shadow-[0_0_24px_rgba(0,0,0,.12)]")
      }
    >
      <div
        aria-hidden="true"
        className={`mx-auto mb-4 h-1 w-20 rounded-full bg-black/15 ${backdrop ? "" : "lg:hidden"}`}
      />
      {children}
    </div>
  );

  if (backdrop) {
    return (
      <div
        className="fixed inset-0 z-[2500] flex items-end bg-black/30 backdrop-blur-[1px]"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {panel}
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2100] flex items-end lg:inset-y-0 lg:end-auto lg:w-[400px] lg:items-stretch">
      {panel}
    </div>
  );
}
