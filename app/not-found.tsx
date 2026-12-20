"use client";

import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18nOptional } from "@/context/I18nContext";

export default function NotFound() {
  const i18n = useI18nOptional();
  const t = (key: string, fallback: string) => (i18n ? i18n.t(key) : fallback);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md space-y-5 rounded-card border-border-subtle p-6 text-center shadow-card sm:p-8">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-primary">
          <FileQuestion className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <div dir="ltr" className="type-kpi font-bold tabular-nums text-slate-900">
            404
          </div>
          <h1 className="type-page-title font-bold tracking-tight text-slate-900">
            {t("error_not_found_title", "الصفحة غير موجودة")}
          </h1>
          <p className="type-body text-slate-600">
            {t(
              "error_not_found_desc",
              "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
            )}
          </p>
        </div>
        <div className="flex justify-center">
          <Button asChild variant="pillPrimary" className="w-full gap-1.5 sm:w-auto">
            <Link href="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{t("error_back_home", "العودة للرئيسية")}</span>
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
