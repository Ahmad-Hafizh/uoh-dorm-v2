"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type KpiGradientTone = "normal" | "warning" | "critical";

const GRADIENT_CARD_STYLES: Record<KpiGradientTone, { card: string; icon: string }> = {
  normal: {
    card: "bg-gradient-to-br from-[#1F74FF] via-[#4A94FF] to-[#76B2FF] shadow-[0_8px_24px_rgba(31,116,255,0.22)] focus-visible:ring-[#1F74FF]/50",
    icon: "text-[#2563EB]",
  },
  warning: {
    card: "bg-gradient-to-br from-[#D97706] via-[#F59E0B] to-[#FBBF24] shadow-[0_8px_24px_rgba(245,158,11,0.24)] focus-visible:ring-[#F59E0B]/50",
    icon: "text-[#D97706]",
  },
  critical: {
    card: "bg-gradient-to-br from-[#DC2626] via-[#EF4444] to-[#F87171] shadow-[0_8px_24px_rgba(239,68,68,0.24)] focus-visible:ring-[#EF4444]/50",
    icon: "text-[#DC2626]",
  },
};

export interface KpiCardProps {
  label: string;
  value: ReactNode;
  subValue?: ReactNode;
  meta?: ReactNode;
  icon: LucideIcon;
  iconClassName?: string;
  iconContainerClassName?: string;
  variant?: "default" | "gradient";
  gradientTone?: KpiGradientTone;
  href?: string;
  onClick?: () => void;
  className?: string;
  "data-testid"?: string;
}

export function KpiCard({
  label,
  value,
  subValue,
  meta,
  icon: Icon,
  iconClassName,
  iconContainerClassName,
  variant = "default",
  gradientTone = "normal",
  href,
  onClick,
  className,
  "data-testid": testId,
}: KpiCardProps) {
  const isGradient = variant === "gradient";
  const gradientPreset = GRADIENT_CARD_STYLES[gradientTone];

  const cardClasses = cn(
    "group relative flex flex-col justify-between rounded-[20px] p-4 sm:p-5 text-start transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2",
    isGradient
      ? cn("text-white", gradientPreset.card)
      : "border border-border-subtle bg-white shadow-card hover:border-slate-200/90 focus-visible:ring-slate-300",
    className,
  );

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "text-[13px] font-medium",
            isGradient ? "text-white/90" : "text-slate-500",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-full",
            isGradient
              ? cn("bg-white shadow-control", gradientPreset.icon)
              : "bg-primary text-white",
            iconContainerClassName,
          )}
        >
          <Icon className={cn("h-[18px] w-[18px]", iconClassName)} />
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span
          className={cn(
            "text-[28px] sm:text-[34px] font-bold leading-none tracking-tight tabular-nums",
            isGradient ? "text-white" : "text-slate-900",
          )}
        >
          {value}
        </span>
        {subValue != null && (
          <span
            className={cn(
              "text-xs font-medium tabular-nums",
              isGradient ? "text-white/90" : "text-slate-400",
            )}
          >
            {subValue}
          </span>
        )}
      </div>

      {meta != null && (
        <div
          className={cn(
            "mt-1.5 text-[11px] font-medium tabular-nums",
            isGradient ? "text-white/80" : "text-slate-500",
          )}
        >
          {meta}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cardClasses} data-testid={testId}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn("w-full", cardClasses)}
        data-testid={testId}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cardClasses} data-testid={testId}>
      {content}
    </div>
  );
}
