"use client";

import { Card } from "@/components/ui/card";
import { type LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = "primary",
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "primary" | "warning" | "success" | "info";
}) {
  const bg = {
    primary: "bg-primary/10 text-primary",
    warning: "bg-amber-100 text-amber-700",
    success: "bg-emerald-100 text-emerald-700",
    info: "bg-sky-100 text-sky-700",
  }[tone];
  return (
    <Card className="p-5 border-slate-200 hover:-translate-y-0.5 hover:shadow-sm transition-transform">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
            {label}
          </div>
          <div className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{value}</div>
          {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
        </div>
        <div className={`grid h-11 w-11 place-items-center rounded-lg ${bg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
