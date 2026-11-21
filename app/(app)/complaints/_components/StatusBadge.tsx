"use client";

import { Badge } from "@/components/ui/badge";
import { ComplaintStatus } from "../_lib/types";

export function StatusBadge({
  status,
  t,
}: {
  status?: ComplaintStatus | string;
  t: (k: string) => string;
}) {
  const s = (status || "PENDING").toUpperCase();
  const map: Record<string, { cls: string; label: string }> = {
    PENDING: { cls: "bg-amber-100 text-amber-800 border-amber-200", label: t("status_pending") },
    ASSIGNED: {
      cls: "bg-purple-100 text-purple-800 border-purple-200",
      label: t("status_assigned"),
    },
    IN_PROGRESS: { cls: "bg-sky-100 text-sky-800 border-sky-200", label: t("status_in_progress") },
    RESOLVED: {
      cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
      label: t("status_resolved"),
    },
    REJECTED: { cls: "bg-red-100 text-red-800 border-red-200", label: t("status_rejected") },
  };
  const current = map[s] || map.PENDING;
  return <Badge className={`${current.cls} border hover:opacity-90`}>{current.label}</Badge>;
}
