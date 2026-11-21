"use client";

import { cn } from "@/lib/utils";

export function Row({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between border-b border-slate-100 pb-2 gap-4",
        className,
      )}
    >
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium tabular-nums text-slate-800 text-end truncate">
        {value || "—"}
      </span>
    </div>
  );
}
