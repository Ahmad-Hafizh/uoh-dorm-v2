export const DEFAULT_RADIUS = 50;
export const MIN_RADIUS = 10;
export const MAX_RADIUS = 1000;

/** The form's check-in radius in meters (fallback: 50 m). */
export function radiusOf(form: { radius?: number | null } | null | undefined): number {
  const r = form?.radius;
  return typeof r === "number" && Number.isFinite(r) ? r : DEFAULT_RADIUS;
}

/** A valid radius from admin input, or null. Whole meters within the allowed range. */
export function cleanRadius(input: unknown): number | null {
  return typeof input === "number" &&
    Number.isInteger(input) &&
    input >= MIN_RADIUS &&
    input <= MAX_RADIUS
    ? input
    : null;
}

/** Great-circle distance in meters between two coordinates (Haversine). */
export function distance(a: number, b: number, c: number, d: number): number {
  const r = Math.PI / 180;
  const x =
    Math.sin(((c - a) * r) / 2) ** 2 +
    Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/** Readings less precise than this are treated as "weakSignal" rather than judged. */
export const MAX_ACCURACY = 100;

export type GeoCheck =
  | { ok: true; distance: number; accuracy: number }
  | { ok: false; reason: "invalid" }
  | { ok: false; reason: "weakSignal" | "outside"; distance: number; accuracy: number };

/**
 * Judges a reported position against a form's check-in area.
 *
 * Accepts when the device's accuracy circle overlaps the check-in area
 * (distance - accuracy <= radius) and reported accuracy <= 100 m.
 */
export function checkPosition(
  p: { latitude: number; longitude: number; accuracy: number },
  s: { latitude: number; longitude: number; radius?: number | null },
): GeoCheck {
  if (
    !Number.isFinite(p.latitude) ||
    Math.abs(p.latitude) > 90 ||
    !Number.isFinite(p.longitude) ||
    Math.abs(p.longitude) > 180 ||
    !Number.isFinite(p.accuracy) ||
    p.accuracy < 0
  ) {
    return { ok: false, reason: "invalid" };
  }
  const d = distance(p.latitude, p.longitude, s.latitude, s.longitude);
  const facts = { distance: Math.round(d), accuracy: Math.round(p.accuracy) };
  if (d - p.accuracy <= radiusOf(s) && p.accuracy <= MAX_ACCURACY) {
    return { ok: true, ...facts };
  }
  if (p.accuracy > MAX_ACCURACY) {
    return { ok: false, reason: "weakSignal", ...facts };
  }
  return { ok: false, reason: "outside", ...facts };
}

/**
 * Redacts/coarsens reported distance for public responses so nearby students still see helpful
 * guidance while remote callers cannot trilaterate the hidden check-in coordinates.
 */
export function publicGeoFacts(
  geo: { distance: number; accuracy: number },
  radius: number,
): { distance?: number; accuracy: number } {
  if (geo.distance <= radius + 300) {
    return {
      distance: geo.distance <= 5 ? geo.distance : Math.round(geo.distance / 10) * 10,
      accuracy: geo.accuracy,
    };
  }
  return { accuracy: geo.accuracy };
}
