import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson } from "@/lib/server/http";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { updateTransportConfigSchema } from "@/lib/schedule/transport-config-validation";
import {
  ensureDefaultTransportSetup,
  toTransportBusDto,
  toTransportConfigDto,
  toTransportTripDto,
  toTransportZoneDto,
} from "@/lib/server/transport-config";

/**
 * GET /api/transport/config — Return master transport configuration, zones, buses, and trips
 * (with bus/zone assignments). Auto-seeds defaults on first access. ADMIN & STAFF only.
 */
export const GET = handle(async () => {
  await requireAnyScope("transport:read", "transport:manage");
  const setup = await ensureDefaultTransportSetup();

  return NextResponse.json(
    {
      config: toTransportConfigDto(setup.config),
      zones: setup.zones.map(toTransportZoneDto),
      buses: setup.buses.map(toTransportBusDto),
      trips: setup.trips.map(toTransportTripDto),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * PATCH /api/transport/config — Update global TransportConfig singleton. ADMIN only.
 */
export const PATCH = handle(async (req: Request) => {
  await requireScope("transport:manage");
  await ensureDefaultTransportSetup();
  const input = updateTransportConfigSchema.parse(await readJson(req));

  const updated = await prisma.transportConfig.update({
    where: { id: "default" },
    data: {
      ...(input.showBusScheduleToStudents !== undefined
        ? { showBusScheduleToStudents: input.showBusScheduleToStudents }
        : {}),
      ...(input.showReturnWavesOnly !== undefined
        ? { showReturnWavesOnly: input.showReturnWavesOnly }
        : {}),
      ...(input.enableBusCheckin !== undefined
        ? { enableBusCheckin: input.enableBusCheckin }
        : {}),
      ...(input.activeMode !== undefined ? { activeMode: input.activeMode } : {}),
      ...(input.outboundCutoffMinute !== undefined
        ? { outboundCutoffMinute: input.outboundCutoffMinute }
        : {}),
      ...(input.earlyReleaseMinDuration !== undefined
        ? { earlyReleaseMinDuration: input.earlyReleaseMinDuration }
        : {}),
      ...(input.examSessionCutoffMinute !== undefined
        ? { examSessionCutoffMinute: input.examSessionCutoffMinute }
        : {}),
      ...(input.noticeEn !== undefined ? { noticeEn: input.noticeEn } : {}),
      ...(input.noticeAr !== undefined ? { noticeAr: input.noticeAr } : {}),
      ...(input.examNoticeEn !== undefined ? { examNoticeEn: input.examNoticeEn } : {}),
      ...(input.examNoticeAr !== undefined ? { examNoticeAr: input.examNoticeAr } : {}),
      ...(input.breakNoticeEn !== undefined ? { breakNoticeEn: input.breakNoticeEn } : {}),
      ...(input.breakNoticeAr !== undefined ? { breakNoticeAr: input.breakNoticeAr } : {}),
    },
  });

  return NextResponse.json({ config: toTransportConfigDto(updated) });
});
