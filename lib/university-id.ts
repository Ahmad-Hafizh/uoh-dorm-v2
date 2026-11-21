/**
 * University ID: an optional "S" followed by digits (e.g. "S202120"). The S is not part of the
 * stored value, so "S202120", "s202120" and "202120" are the same student.
 *
 * - Stored (user.universityId, the Better Auth username): digits only → "202120".
 * - Shown in the UI: with the S → "S202120" (formatUniversityId).
 *
 * Used by Better Auth's username plugin (sign-in lookup) and by the students API, so both
 * always agree on the canonical value. Safe to import on the client.
 */

/** Stored form: digits only. */
export const UNIVERSITY_ID_DIGITS = /^\d+$/;
export const UNIVERSITY_ID_MAX_DIGITS = 30;

/**
 * Raw input → stored form: trims surrounding whitespace and drops one leading "S"/"s".
 * Does not validate; check the result with isValidUniversityId.
 */
export function normalizeUniversityId(raw: string): string {
  const id = raw.trim();
  return /^[Ss]/.test(id) ? id.slice(1) : id;
}

/** True when a normalized ID is digits only, within the length limit. */
export function isValidUniversityId(normalized: string): boolean {
  return (
    normalized.length > 0 &&
    normalized.length <= UNIVERSITY_ID_MAX_DIGITS &&
    UNIVERSITY_ID_DIGITS.test(normalized)
  );
}

/** Stored (or raw) value → display form with the S, e.g. "202120" → "S202120". */
export function formatUniversityId(value: string | null | undefined): string | null {
  if (!value) return null;
  return `S${normalizeUniversityId(value)}`;
}

export const UNIVERSITY_ID_ERROR = "must be S followed by digits, e.g. S202120 (no spaces or symbols)";
