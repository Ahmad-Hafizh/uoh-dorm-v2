import { NextResponse, type NextRequest } from "next/server";
import { getCookieCache, getSessionCookie } from "better-auth/cookies";
import { canAccessStaffRoute } from "@/lib/rbac-shared";
import { CALLBACK_URL_HEADER, sanitizeCallbackUrl, withCallbackUrl } from "@/lib/callback-url";

/**
 * Optimistic route protection (replaces the client-side redirects in AuthGuard/GuestGuard).
 *
 * This is NOT the security boundary: data endpoints must still check the session and role
 * themselves. Proxy only decides where to send the user before a page renders.
 */

const PUBLIC_ROUTES = ["/login"];

// Accessible to both guests (QR scanners) and signed-in users without redirecting.
const OPEN_ROUTES = ["/f"];

// Accounts created with an initial password (students) are kept here until they change it.
const CHANGE_PASSWORD = "/change-password";

// Staff-restricted route prefixes (guarded via `canAccessStaffRoute` from lib/rbac-shared.ts).
// A trailing slash restricts subpaths only (e.g. "/forms/" guards /forms/new, /forms/[id], /forms/[id]/responses while allowing /forms).
const RESTRICTED_PREFIXES = ["/students", "/staff", "/forms/", "/transport"];

const matches = (pathname: string, route: string) =>
  route.endsWith("/")
    ? pathname.startsWith(route) && pathname.length > route.length
    : pathname === route || pathname.startsWith(`${route}/`);

type ProxyUser = {
  id: string;
  role?: string | null;
  mustChangePassword?: boolean | null;
  staffScopes?: string[] | null;
};

/**
 * Resolve the signed-in user. Reads Better Auth's signed cookie cache first (no network);
 * falls back to /api/auth/get-session so proxy.ts stays edge-compatible without bundling pg/Prisma.
 * Pass `bypassCache: true` on guest-only routes (/login) so a stale cookie cache cannot bounce
 * between "/" and "/login" when AppGroupLayout validates against the DB.
 */
async function getUser(
  request: NextRequest,
  opts: { bypassCache?: boolean } = {},
): Promise<ProxyUser | null> {
  if (!opts.bypassCache) {
    const cached = await getCookieCache(request);
    if (cached?.user) return cached.user as ProxyUser;
  }
  if (!getSessionCookie(request)) return null;
  try {
    const url = new URL("/api/auth/get-session", request.url);
    if (opts.bypassCache) {
      url.searchParams.set("disableCookieCache", "true");
    }
    const res = await fetch(url, {
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const session = (await res.json()) as { user?: ProxyUser } | null;
    return session?.user ?? null;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const currentTarget = `${pathname}${search}`;
  const redirect = (to: string) =>
    NextResponse.redirect(new URL(to, request.url));
  const nextWithPath = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(CALLBACK_URL_HEADER, currentTarget);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };

  // Public QR form pages: always accessible to guests and signed-in users alike.
  if (OPEN_ROUTES.some((r) => matches(pathname, r))) {
    return nextWithPath();
  }

  // Guest-only pages: send signed-in users home. Validates live DB session (bypassing cookie cache)
  // so a stale cookie can't bounce between "/" and "/login".
  if (PUBLIC_ROUTES.some((r) => matches(pathname, r))) {
    const user = await getUser(request, { bypassCache: true });
    if (!user) return NextResponse.next();
    const cb = sanitizeCallbackUrl(request.nextUrl.searchParams.get("callbackUrl"));
    return redirect(user.mustChangePassword ? withCallbackUrl(CHANGE_PASSWORD, cb) : cb);
  }

  // Everything else needs a session. Presence of the cookie is enough here;
  // AuthGuard sends the user back to /login if it turns out to be invalid.
  if (!getSessionCookie(request)) {
    const cb = matches(pathname, CHANGE_PASSWORD)
      ? request.nextUrl.searchParams.get("callbackUrl")
      : currentTarget;
    return redirect(withCallbackUrl("/login", cb));
  }

  // Initial password still in use: only the change-password page is reachable
  // (the API enforces the same through requireSession).
  if (matches(pathname, CHANGE_PASSWORD)) return nextWithPath();
  const user = await getUser(request);
  if (user?.mustChangePassword) return redirect(withCallbackUrl(CHANGE_PASSWORD, currentTarget));

  // Scope- and role-restricted pages: fail closed when user or required scope is missing.
  const restricted = RESTRICTED_PREFIXES.find((r) => matches(pathname, r));
  if (restricted) {
    if (!user) return redirect(withCallbackUrl("/login", currentTarget));
    if (!canAccessStaffRoute(user, pathname)) {
      if (restricted === "/transport" && user.role === "STUDENT") {
        return redirect("/schedule");
      }
      return redirect("/");
    }
  }

  return nextWithPath();
}

export const config = {
  matcher: [
    // All pages except API routes, Next internals and static files.
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.[\\w]+$).*)",
  ],
};
