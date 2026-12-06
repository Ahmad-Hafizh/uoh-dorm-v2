"use client";

import { Switch } from "@/components/ui/switch";

export function PermissionRow({
  title,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange?: (val: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="text-xs font-medium text-slate-900">{title}</div>
        <div className="text-[11px] text-slate-500">{description}</div>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-label={title}
      />
    </div>
  );
}
