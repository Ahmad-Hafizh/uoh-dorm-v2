export const CALLBACK_URL_HEADER = "x-uoh-callback-url";

const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;

/**
 * Strictly validates an internal relative callbackUrl path so redirects can never
 * leave the application origin or loop back onto auth pages.
 */
export function sanitizeCallbackUrl(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed) return "/";
  if (CONTROL_CHAR_RE.test(trimmed) || trimmed.includes("\\")) return "/";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "http://local.invalid");
  } catch {
    return "/";
  }
  if (parsed.origin !== "http://local.invalid" || !parsed.pathname.startsWith("/")) {
    return "/";
  }

  if (
    parsed.pathname === "/login" ||
    parsed.pathname.startsWith("/login/") ||
    parsed.pathname === "/change-password" ||
    parsed.pathname.startsWith("/change-password/")
  ) {
    return "/";
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function withCallbackUrl(basePath: string, callbackUrl: string | null | undefined): string {
  const safe = sanitizeCallbackUrl(callbackUrl);
  if (safe === "/") return basePath;
  return `${basePath}?callbackUrl=${encodeURIComponent(safe)}`;
}
