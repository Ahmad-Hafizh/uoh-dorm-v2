"use client";

import type { LucideIcon } from "lucide-react";

export function PermissionSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-border bg-slate-50/60 p-4">
      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
        <span>{title}</span>
      </div>
      <div className="divide-y divide-slate-200/70">{children}</div>
    </div>
  );
}
