"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useI18nOptional } from "@/context/I18nContext";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  meta?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  backLabel,
  actions,
  meta,
  className,
}: PageHeaderProps) {
  const i18n = useI18nOptional();
  const resolvedBackLabel = backLabel ?? i18n?.t("back") ?? "Back";

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label={resolvedBackLabel}
            title={resolvedBackLabel}
            className="grid h-10 w-10 sm:h-9 sm:w-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-control transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4 rtl-flip" />
          </Link>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {meta}
          </div>
          {subtitle && <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}
        </div>
      </div>

      {actions && (
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
