import { NextResponse } from "next/server";
import { handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { parseTransportAnalyticsQuery } from "@/lib/schedule/analytics-validation";
import { getTransportAnalytics } from "@/lib/server/transport-analytics";

/**
 * GET /api/schedules/transport-analytics — Aggregated bus demand, wave allocation,
 * permission exclusions (DATE mode), weekly matrix, and compliance roster (ADMIN & STAFF only).
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);
  const query = parseTransportAnalyticsQuery(searchParams);
  const data = await getTransportAnalytics(query);

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
});
