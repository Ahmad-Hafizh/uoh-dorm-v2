import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import AppLayout from "./_components/AppLayout";

async function AuthGate({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/change-password");

  return <AppLayout>{children}</AppLayout>;
}

/**
 * Server-side auth + forced-password-change gate for every page under (app)/*.
 * Wrapped in <Suspense> for Next.js 16 streaming/prerender compliance while still checking the
 * live DB session before rendering any app page.
 */
export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
