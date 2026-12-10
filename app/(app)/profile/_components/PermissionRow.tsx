"use client";

import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/context/I18nContext";
import { cn } from "@/lib/utils";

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
  const { t } = useI18n();

  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-2 last:pb-1">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "type-body font-semibold",
              disabled ? "text-slate-500" : "text-slate-900",
            )}
          >
            {title}
          </span>
          {disabled && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold leading-none text-slate-500">
              {t("profile_locked_badge")}
            </span>
          )}
        </div>
        <div className="type-meta text-slate-500">{description}</div>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-label={title}
        className="shrink-0"
      />
    </div>
  );
}
