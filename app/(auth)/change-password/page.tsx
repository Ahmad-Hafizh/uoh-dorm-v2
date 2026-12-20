import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sanitizeCallbackUrl, withCallbackUrl } from "@/lib/callback-url";
import { ChangePasswordClient } from "./_components/ChangePasswordClient";

type SearchParams = Promise<{ callbackUrl?: string | string[] }>;

async function ChangePasswordGate({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawCb = typeof params.callbackUrl === "string" ? params.callbackUrl : undefined;
  const safeCb = sanitizeCallbackUrl(rawCb);

  // Always verify the live DB session (bypassing cookie cache) so stale cookies on Safari iOS
  // redirect cleanly to /login instead of failing with 401 on form submission.
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session) {
    redirect(withCallbackUrl("/login", safeCb));
  }

  return <ChangePasswordClient callbackUrl={safeCb} />;
}

/**
 * Change password route. Wrapped in <Suspense> for Next.js 16 Cache Components compliance while
 * validating the live session server-side before rendering the form.
 */
export default function ChangePasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={null}>
      <ChangePasswordGate searchParams={searchParams} />
    </Suspense>
  );
}
