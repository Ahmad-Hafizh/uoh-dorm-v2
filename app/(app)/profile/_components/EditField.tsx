"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/context/I18nContext";
import { cn } from "@/lib/utils";
import { Lock } from "lucide-react";

const LTR_INPUT_TYPES = new Set(["date", "datetime-local", "email", "number", "tel", "url"]);

export function EditField({
  label,
  value,
  onChange,
  disabled = false,
  type = "text",
  required = false,
  dir,
  lockedLabel,
  placeholder,
  inputMode,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  type?: string;
  required?: boolean;
  dir?: "ltr" | "rtl";
  lockedLabel?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  error?: string | null;
}) {
  const { t } = useI18n();
  const resolvedLockedLabel = lockedLabel ?? t("profile_locked_badge");
  const resolvedDir = dir ?? (LTR_INPUT_TYPES.has(type) ? "ltr" : undefined);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="type-label font-semibold text-slate-700">{label}</Label>
        {disabled && (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 type-badge font-semibold text-slate-500">
            <Lock className="h-2.5 w-2.5" />
            {resolvedLockedLabel}
          </span>
        )}
      </div>
      <Input
        type={type}
        dir={resolvedDir}
        inputMode={inputMode}
        placeholder={placeholder}
        required={required && !disabled}
        disabled={disabled}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn(
          "bg-white",
          resolvedDir === "ltr" && "text-start tabular-nums",
          disabled && "bg-slate-50 cursor-not-allowed opacity-75",
          error && "border-rose-400 focus-visible:ring-rose-400",
        )}
      />
      {error && <p className="type-meta text-rose-600">{error}</p>}
    </div>
  );
}
