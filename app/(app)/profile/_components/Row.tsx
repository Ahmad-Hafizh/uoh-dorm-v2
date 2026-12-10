"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export function Row({
  label,
  value,
  ltr = false,
  locked = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
  locked?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <span className="truncate">{label}</span>
        {locked && <Lock className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />}
      </div>
      <div
        dir={ltr ? "ltr" : undefined}
        className={cn(
          "type-body font-semibold text-slate-900 break-words",
          ltr && "text-start tabular-nums",
        )}
      >
        {value || "—"}
      </div>
    </div>
  );
}
