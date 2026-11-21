import { headers } from "next/headers";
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

/** Current session, or 401. */
export async function requireSession(): Promise<Session> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new HttpError(401, "Not authenticated");
  return session;
}

/** Current session whose role is one of `roles`, or 401/403. */
export async function requireRole(...roles: AppRole[]): Promise<Session> {
  const session = await requireSession();
  if (!roles.includes(session.user.role as AppRole)) throw forbidden();
  return session;
}

/** Wraps a route handler: turns thrown errors into `{ detail }` JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}

function toErrorResponse(e: unknown): Response {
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
    if (e.code === "P2025") return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  console.error(e);
  return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
}

/** Parse a JSON body, 400 if it isn't an object. */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw badRequest("Invalid JSON body");
  return body as Record<string, unknown>;
}
