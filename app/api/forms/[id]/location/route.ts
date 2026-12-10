import { NextResponse } from "next/server";
import { handle, readJson } from "@/lib/server/http";
import { findPublicForm, withTransientRetry } from "@/lib/server/forms";
import { checkPosition, publicGeoFacts, radiusOf } from "@/lib/forms/geo";
import { scheduleState } from "@/lib/forms/schedule";

type Ctx = { params: Promise<{ id: string }> };

// Per-instance throttle to deter automated geofence probing / coordinate trilateration.
const PROBE_WINDOW_MS = 10 * 60 * 1000;
const MAX_PROBES_PER_WINDOW = 20;
const probeTracker = new Map<string, { count: number; resetAt: number }>();

function probeKey(req: Request, formId: string): string {
  const fwd = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for");
  const ip = (fwd?.split(",")[0]?.trim() || "local").slice(0, 64);
  return `${ip}:${formId}`;
}

function consumeProbe(key: string): boolean {
  const now = Date.now();
  if (probeTracker.size > 4000) probeTracker.clear();
  const entry = probeTracker.get(key);
  if (!entry || now > entry.resetAt) {
    probeTracker.set(key, { count: 1, resetAt: now + PROBE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_PROBES_PER_WINDOW) return false;
  entry.count += 1;
  return true;
}

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!consumeProbe(probeKey(req, id))) {
    return NextResponse.json(
      { code: "rateLimit", detail: "Too many location checks. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  const body = await readJson(req);

  const form = await withTransientRetry(() => findPublicForm(id));
  if (!form) {
    return NextResponse.json({ code: "notConfigured", detail: "Form not found" }, { status: 404 });
  }
  if (form.draft) {
    return NextResponse.json({ code: "notPublished", detail: "Form is not published yet" }, { status: 403 });
  }
  const sch = scheduleState(form);
  if (sch.state !== "open") {
    return NextResponse.json({ code: sch.state, at: sch.at, detail: "Form is closed" }, { status: 403 });
  }
  if (!form.useLocation) {
    return NextResponse.json({ ok: true });
  }
  if (form.latitude === null || form.longitude === null) {
    return NextResponse.json({ code: "notConfigured", detail: "Location is not configured" }, { status: 409 });
  }

  const r = radiusOf(form);
  const geo = checkPosition(
    {
      latitude: body.latitude as number,
      longitude: body.longitude as number,
      accuracy: body.accuracy as number,
    },
    { latitude: form.latitude, longitude: form.longitude, radius: r },
  );

  if (geo.ok) {
    return NextResponse.json({ ok: true, ...publicGeoFacts(geo, r) });
  }
  if (geo.reason === "invalid") {
    return NextResponse.json({ code: "gps", detail: "Invalid GPS coordinates" }, { status: 400 });
  }
  return NextResponse.json(
    {
      code: geo.reason,
      ...publicGeoFacts(geo, r),
      detail: geo.reason === "weakSignal" ? "Weak GPS signal" : "Outside check-in area",
    },
    { status: 400 },
  );
});
