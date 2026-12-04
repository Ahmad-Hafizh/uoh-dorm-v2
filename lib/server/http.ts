import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { Prisma } from "@/prisma/generated/prisma/client";
import { auth, type Session } from "@/lib/auth";
import type { AppRole } from "@/lib/permissions";

/** Error with an HTTP status. The UI reads `detail` (see formatApiError in lib/api.ts). */
export class HttpError extends Error {
  constructor(
    public status: number,
    public detail: string,
  ) {
    super(detail);
  }
}

export const badRequest = (detail: string) => new HttpError(400, detail);
export const notFound = (detail = "Not found") => new HttpError(404, detail);
export const forbidden = (detail = "Forbidden") => new HttpError(403, detail);
export const conflict = (detail: string) => new HttpError(409, detail);

export const PASSWORD_CHANGE_REQUIRED = "Password change required";

/**
 * Current session, or 401. Accounts that still have their initial password get 403 until they
 * change it, except on routes that pass `allowPasswordChange` (the change-password route).
 */
export async function requireSession(
  opts: { allowPasswordChange?: boolean } = {},
): Promise<Session> {
  // Read the session from the database, not the 5-minute signed cookie cache, so a demotion,
  // ban, removal or "sign out other devices" takes effect on the next API call. (proxy.ts still
  // uses the cache: it only decides page redirects and is not the security boundary.)
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session) throw new HttpError(401, "Not authenticated");
  if (session.user.mustChangePassword && !opts.allowPasswordChange) {
    throw forbidden(PASSWORD_CHANGE_REQUIRED);
  }
  return session;
}

/** Current session whose role is one of `roles`, or 401/403. */
export async function requireRole(...roles: AppRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.user.role as AppRole)) throw forbidden();
  return session;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Blocks cross-origin / same-site-subdomain CSRF on cookie-authenticated mutations.
 * Verifies Sec-Fetch-Site (when sent by modern browsers) and Origin against the request host.
 */
function requireSameOrigin(req: Request) {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return;

  const fetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw forbidden("Cross-origin request blocked");
  }

  const origin = req.headers.get("origin");
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      throw forbidden("Invalid Origin header");
    }
    const reqHost = (req.headers.get("host") ?? new URL(req.url).host).toLowerCase();
    const allowedHosts = new Set([reqHost]);
    if (process.env.BETTER_AUTH_URL) {
      try {
        allowedHosts.add(new URL(process.env.BETTER_AUTH_URL).host.toLowerCase());
      } catch {
        // Ignore malformed BETTER_AUTH_URL
      }
    }
    if (!allowedHosts.has(originHost)) {
      throw forbidden("Cross-origin request blocked");
    }
  }
}

/** Wraps a route handler: enforces same-origin CSRF checks on mutations and turns thrown errors into `{ detail }` JSON. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const method = args[0] instanceof Request ? args[0].method.toUpperCase() : undefined;
    try {
      if (args[0] instanceof Request) {
        requireSameOrigin(args[0]);
      }
      return await fn(...args);
    } catch (e) {
      unstable_rethrow(e);
      return toErrorResponse(e, method);
    }
  };
}

function toErrorResponse(e: unknown, method?: string): Response {
  if (e instanceof HttpError) return NextResponse.json({ detail: e.detail }, { status: e.status });
  if (e instanceof z.ZodError) {
    const detail = e.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    return NextResponse.json({ detail }, { status: 422 });
  }
  if (isAPIError(e)) {
    const detail = (e.body as { message?: string } | undefined)?.message ?? e.message;
    return NextResponse.json({ detail }, { status: e.statusCode });
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") {
      const target = (e.meta?.target as string[] | string | undefined) ?? "field";
      return NextResponse.json(
        { detail: `${Array.isArray(target) ? target.join(", ") : target} already exists` },
        { status: 409 },
      );
    }
    if (e.code === "P2003") {
      if (method === "DELETE") {
        return NextResponse.json(
          { detail: "Cannot delete this record because it is still referenced by other records" },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { detail: "Referenced record does not exist" },
        { status: 400 },
      );
    }
    if (e.code === "P2025") return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  console.error(e);
  return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
}

/** Parse a JSON body, requiring application/json Content-Type (blocks simple text/plain CSRF). */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("application/json")) {
    throw new HttpError(415, "Content-Type must be application/json");
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw badRequest("Invalid JSON body");
  return body as Record<string, unknown>;
}
