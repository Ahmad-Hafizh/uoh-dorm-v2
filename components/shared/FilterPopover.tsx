"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/context/I18nContext";

export function FilterPopover({
  activeCount = 0,
  onReset,
  testId = "filter-popover-btn",
  children,
}: {
  activeCount?: number;
  onReset?: () => void;
  testId?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={testId}
          aria-expanded={open}
          className={`inline-flex h-10 sm:h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 shadow-control type-action font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 ${
            activeCount > 0
              ? "border-blue-200 bg-blue-50 text-primary hover:bg-blue-100"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
          <span>{t("filter")}</span>
          {activeCount > 0 && (
            <span
              dir="ltr"
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 type-badge font-bold text-white tabular-nums"
            >
              {activeCount}
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-[min(19.5rem,calc(100vw-2.5rem))] space-y-3.5 p-4"
        data-testid={`${testId}-content`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <span className="type-label font-semibold text-slate-900">{t("filter")}</span>
          {activeCount > 0 && onReset && (
            <button
              type="button"
              onClick={onReset}
              data-testid={`${testId}-reset`}
              className="type-meta font-semibold text-primary transition-colors hover:underline"
            >
              {t("clear_filters")}
            </button>
          )}
        </div>

        <div className="space-y-3">{children}</div>
      </PopoverContent>
    </Popover>
  );
}
