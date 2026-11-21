"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock } from "lucide-react";

export function EditField({
  label,
  value,
  onChange,
  disabled = false,
  type = "text",
  required = false,
  lockedLabel = "مغلق",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  type?: string;
  required?: boolean;
  lockedLabel?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs">{label}</Label>
        {disabled && (
          <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/60 px-1.5 py-0.5 rounded flex items-center gap-1 font-normal">
            <Lock className="h-2.5 w-2.5" />
            {lockedLabel}
          </span>
        )}
      </div>
      <Input
        type={type}
        required={required && !disabled}
        disabled={disabled}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className={disabled ? "bg-slate-50 cursor-not-allowed opacity-75" : ""}
      />
    </div>
  );
}
