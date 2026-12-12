import { HttpError } from "@/lib/server/http";

/**
 * Per-instance failed-attempt throttle for routes that invoke Better Auth's
 * programmatic `auth.api.changePassword` (bypassing Better Auth's HTTP router rate limiter).
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_WINDOW = 5;
const MAX_ENTRIES = 2000;

const failureTracker = new Map<string, { count: number; resetAt: number }>();

export function assertPasswordChangeAllowed(userId: string): void {
  const entry = failureTracker.get(userId);
  if (!entry) return;
  if (Date.now() > entry.resetAt) {
    failureTracker.delete(userId);
    return;
  }
  if (entry.count >= MAX_FAILURES_PER_WINDOW) {
    throw new HttpError(
      429,
      "Too many failed password attempts. Please wait a few minutes and try again.",
    );
  }
}

export function recordPasswordChangeFailure(userId: string): void {
  const now = Date.now();
  if (failureTracker.size > MAX_ENTRIES) {
    failureTracker.clear();
  }
  const entry = failureTracker.get(userId);
  if (!entry || now > entry.resetAt) {
    failureTracker.set(userId, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearPasswordChangeFailures(userId: string): void {
  failureTracker.delete(userId);
}
