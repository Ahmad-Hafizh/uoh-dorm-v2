"use client";

import { AlertTriangle, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18nOptional } from "@/context/I18nContext";
import { cn } from "@/lib/utils";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  className?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel,
  retrying = false,
  className,
}: ErrorStateProps) {
  const i18n = useI18nOptional();
  const resolvedTitle = title ?? i18n?.t("error_title") ?? "Something went wrong";
  const resolvedMessage =
    message ?? i18n?.t("error_generic") ?? "We couldn't load this data. Please try again.";
  const resolvedRetry = retryLabel ?? i18n?.t("retry") ?? "Retry";

  return (
    <div
      role="alert"
      className={cn(
        "rounded-2xl border border-rose-200 bg-rose-50/80 p-5 sm:p-6 text-center",
        className,
      )}
    >
      <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-rose-100 text-rose-600">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-rose-900">{resolvedTitle}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-rose-700/90">{resolvedMessage}</p>
      {onRetry && (
        <div className="mt-4 flex justify-center">
          <Button
            type="button"
            variant="pillSecondary"
            onClick={onRetry}
            disabled={retrying}
            className="min-h-10 sm:h-9 gap-1.5 border-rose-200 text-rose-800 hover:bg-rose-100/70"
          >
            {retrying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCw className="h-3.5 w-3.5" />
            )}
            <span>{resolvedRetry}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
