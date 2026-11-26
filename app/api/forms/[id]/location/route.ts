import { NextResponse } from "next/server";
import { handle, readJson } from "@/lib/server/http";
import { findPublicForm, withTransientRetry } from "@/lib/server/forms";
import { checkPosition } from "@/lib/forms/geo";
import { scheduleState } from "@/lib/forms/schedule";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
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

  const geo = checkPosition(
    {
      latitude: body.latitude as number,
      longitude: body.longitude as number,
      accuracy: body.accuracy as number,
    },
    { latitude: form.latitude, longitude: form.longitude, radius: form.radius },
  );

  if (geo.ok) {
    return NextResponse.json({ ok: true, distance: geo.distance, accuracy: geo.accuracy });
  }
  if (geo.reason === "invalid") {
    return NextResponse.json({ code: "gps", detail: "Invalid GPS coordinates" }, { status: 400 });
  }
  return NextResponse.json(
    {
      code: geo.reason,
      distance: geo.distance,
      accuracy: geo.accuracy,
      detail: geo.reason === "weakSignal" ? "Weak GPS signal" : "Outside check-in area",
    },
    { status: 400 },
  );
});
