"use client";

import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Flame } from "lucide-react";
import { ComplaintPriority } from "../_lib/types";

export function PriorityBadge({
  priority,
  t,
}: {
  priority?: ComplaintPriority | string;
  t: (k: string) => string;
}) {
  const p = (priority || "MEDIUM").toUpperCase();
  if (p === "URGENT") {
    return (
      <Badge className="bg-rose-100 text-rose-800 border border-rose-300 font-semibold gap-1 hover:bg-rose-100 shadow-xs animate-pulse">
        <Flame className="h-3 w-3 text-rose-600" />
        {t("priority_urgent")}
      </Badge>
    );
  }
  if (p === "HIGH") {
    return (
      <Badge className="bg-orange-100 text-orange-800 border border-orange-300 font-medium gap-1 hover:bg-orange-100">
        <AlertTriangle className="h-3 w-3 text-orange-600" />
        {t("priority_high")}
      </Badge>
    );
  }
  if (p === "LOW") {
    return (
      <Badge className="bg-slate-100 text-slate-700 border border-slate-200 gap-1 hover:bg-slate-100">
        {t("priority_low")}
      </Badge>
    );
  }
  return (
    <Badge className="bg-blue-50 text-blue-700 border border-blue-200 gap-1 hover:bg-blue-50">
      {t("priority_medium")}
    </Badge>
  );
}
