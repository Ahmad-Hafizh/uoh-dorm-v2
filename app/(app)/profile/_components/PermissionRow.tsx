"use client";

import { Switch } from "@/components/ui/switch";

export function PermissionRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2.5 gap-4">
      <div className="space-y-0.5">
        <div className="text-xs font-medium text-slate-900">{title}</div>
        <div className="text-[11px] text-muted-foreground">{description}</div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
