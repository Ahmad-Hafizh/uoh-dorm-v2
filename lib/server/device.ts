import { randomUUID } from "node:crypto";

// Anonymous per-browser id used to enforce one submission per device per form.
// HttpOnly so page scripts cannot read or rewrite it.
const COOKIE_NAME = "uoh_form_device";
const ONE_YEAR = 365 * 24 * 60 * 60;

/** The request's device id, or a new one plus the Set-Cookie header to store it. */
export function deviceFor(cookieHeader: string | null): { id: string; setCookie?: string } {
  const pattern = new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([0-9a-f-]{36})(?:;|$)`);
  const existing = cookieHeader?.match(pattern)?.[1];
  if (existing) return { id: existing };
  const id = randomUUID();
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return {
    id,
    setCookie: `${COOKIE_NAME}=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${ONE_YEAR}${secure}`,
  };
}
