"use client";

import { Badge } from "@/components/ui/badge";

export function statusBadge(status: string, t: (key: string) => string) {
  const norm = (status || "").toUpperCase();
  const map: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    APPROVED: "bg-blue-100 text-blue-800 border-blue-200",
    ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold",
    COMPLETED: "bg-slate-100 text-slate-800 border-slate-200",
    REJECTED: "bg-red-100 text-red-800 border-red-200",
    CANCELLED: "bg-slate-100 text-slate-700 border-slate-300",
  };
  return (
    <Badge variant="outline" className={map[norm] || "bg-slate-100 text-slate-700"}>
      {t(norm) || t(status.toLowerCase()) || status}
    </Badge>
  );
}
