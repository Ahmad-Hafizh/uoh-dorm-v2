import { NextResponse } from "next/server";
import { badRequest, handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { getRiyadhDateRange } from "@/lib/schedule/analytics-validation";
import { getExamTransportAnalytics } from "@/lib/server/exams";

/**
 * GET /api/exams/transport-analytics?termId=...&date=YYYY-MM-DD&zoneId=... —
 * Final Exam Mode (`EXAM`) 4-slot bus analytics (08:00, 11:00, 11:40, 15:00),
 * chronological exam dates overview, two-exams-stay detection, zone breakdowns,
 * and assigned fleet comparison. ADMIN & STAFF only.
 */
export const GET = handle(async (req: Request) => {
  await requireAnyScope("transport:read", "transport:manage");
  const { searchParams } = new URL(req.url);

  const termId = searchParams.get("termId")?.trim() || null;
  const dateParam = searchParams.get("date")?.trim() || null;
  const zoneId = searchParams.get("zoneId")?.trim() || null;
  const lang: "en" | "ar" = searchParams.get("lang")?.toLowerCase() === "ar" ? "ar" : "en";

  if (dateParam && !getRiyadhDateRange(dateParam)) {
    throw badRequest("date must be a valid YYYY-MM-DD calendar date");
  }

  const data = await getExamTransportAnalytics({
    termId,
    date: dateParam,
    zoneId,
    lang,
  });

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
});
