"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18nOptional } from "@/context/I18nContext";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const i18n = useI18nOptional();
  const t = (key: string, fallback: string) => (i18n ? i18n.t(key) : fallback);

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md space-y-5 rounded-card border-border-subtle p-6 text-center shadow-card sm:p-8">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="type-page-title font-bold tracking-tight text-slate-900">
            {t("error_boundary_title", "حدث خطأ غير متوقع")}
          </h1>
          <p className="type-body text-slate-600">
            {t(
              "error_boundary_desc",
              "تعذّر تحميل هذه الصفحة بسبب خطأ غير متوقع. يرجى المحاولة مرة أخرى أو العودة إلى الرئيسية.",
            )}
          </p>
          {error.digest && (
            <p dir="ltr" className="type-meta tabular-nums text-slate-400">
              Ref: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button asChild variant="pillSecondary" className="w-full gap-1.5 sm:w-auto">
            <Link href="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{t("error_back_home", "العودة للرئيسية")}</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="pillPrimary"
            className="w-full gap-1.5 sm:w-auto"
            onClick={() => reset()}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t("error_retry", "حاول مرة أخرى")}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
