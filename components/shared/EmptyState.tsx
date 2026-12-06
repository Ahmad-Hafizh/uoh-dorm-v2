import * as React from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: LucideIcon | ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

function isIconComponent(icon: LucideIcon | ReactNode): icon is LucideIcon {
  if (React.isValidElement(icon)) return false;
  if (typeof icon === "function") return true;
  if (typeof icon === "object" && icon !== null && "$$typeof" in icon) return true;
  return false;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-slate-200/80 bg-slate-50/50 px-4 text-center",
        compact ? "py-6" : "py-10",
        className,
      )}
    >
      {icon != null && (
        <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-white text-slate-500 shadow-control">
          {isIconComponent(icon) ? React.createElement(icon, { className: "h-5 w-5" }) : icon}
        </div>
      )}
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
