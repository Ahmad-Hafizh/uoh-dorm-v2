"use client";

export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums text-slate-800 text-end truncate max-w-[200px]">
        {value || "—"}
      </span>
    </div>
  );
}
