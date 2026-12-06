"use client";

import { cn } from "@/lib/utils";

export function Row({
  label,
  value,
  ltr = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between border-b border-slate-100 pb-2.5 gap-4",
        className,
      )}
    >
      <span className="text-xs text-slate-500 shrink-0">{label}</span>
      <span
        dir={ltr ? "ltr" : undefined}
        className="font-medium tabular-nums text-slate-800 text-end truncate"
      >
        {value || "—"}
      </span>
    </div>
  );
}
