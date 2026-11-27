import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import { geofenceSettingsSchema, getGeofenceSettings } from "@/lib/server/permissions";

/** GET /api/settings/geofence — Authenticated users read dorm return geofence config. */
export const GET = handle(async () => {
  await requireSession();
  const settings = await getGeofenceSettings();
  return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
});

/** PATCH /api/settings/geofence — ADMIN updates dorm return geofence config. */
export const PATCH = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const parsed = geofenceSettingsSchema.parse(await readJson(req));

  await prisma.systemSetting.upsert({
    where: { id: "global" },
    create: { id: "global", permissionGeofence: parsed },
    update: { permissionGeofence: parsed },
  });

  return NextResponse.json(parsed);
});
