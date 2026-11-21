"use client";

import { Badge } from "@/components/ui/badge";

export function statusBadge(status: string, t: (key: string) => string) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800 hover:bg-amber-100",
    in_progress: "bg-sky-100 text-sky-800 hover:bg-sky-100",
    approved: "bg-primary/10 text-primary hover:bg-primary/15",
    rejected: "bg-red-100 text-red-800 hover:bg-red-100",
    completed: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
    cancelled: "bg-slate-200 text-slate-700 hover:bg-slate-200",
  };
  const key = (status || "").toLowerCase();
  return <Badge className={map[key] || "bg-slate-100 text-slate-800"}>{t(key)}</Badge>;
}
