"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body className="flex min-h-dvh items-center justify-center bg-slate-50 p-4 text-slate-900 antialiased">
        <div className="w-full max-w-md space-y-5 rounded-[20px] border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              حدث خطأ غير متوقع
            </h1>
            <p className="text-sm text-slate-600">
              تعذّر تحميل النظام مؤقتاً. يرجى إعادة المحاولة.
            </p>
            <div className="pt-2 border-t border-slate-100" dir="ltr">
              <h2 className="text-base font-semibold text-slate-800">
                Something went wrong
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                The application encountered an unexpected error. Please reload the page.
              </p>
            </div>
            {error.digest && (
              <p dir="ltr" className="text-xs tabular-nums text-slate-400">
                Ref: {error.digest}
              </p>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
            >
              الرئيسية / Home
            </Link>
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
            >
              إعادة المحاولة / Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
