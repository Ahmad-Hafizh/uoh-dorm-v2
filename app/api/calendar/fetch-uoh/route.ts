import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest, handle } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { classifyCalendarImportPreview } from "@/lib/server/calendar-import";
import {
  fetchUohCalendarPreview,
  isAllowedUohUrl,
  UOH_CALENDAR_DEFAULT_URL,
} from "@/lib/server/uoh-calendar-fetch";

const fetchUohRequestSchema = z.object({
  url: z.string().trim().max(500).optional(),
  academicYear: z.string().trim().min(2).max(20).optional(),
});

/**
 * POST /api/calendar/fetch-uoh — Fetch and parse the official UoH Academic Calendar webpage
 * (`https://www.uoh.edu.sa/Ar/Pages/AcademicCalender.aspx`), filter non-academic noise,
 * and classify rows as `CREATE` vs `UPDATE` against existing DB records.
 * ADMIN & STAFF only.
 */
export const POST = handle(async (req: Request) => {
  await requireScope("calendar:manage");

  let parsedBody: z.infer<typeof fetchUohRequestSchema> = {};
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("application/json")) {
    const raw = await req.json().catch(() => ({}));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      parsedBody = fetchUohRequestSchema.parse(raw);
    }
  }

  const targetUrl = parsedBody.url || UOH_CALENDAR_DEFAULT_URL;
  if (!isAllowedUohUrl(targetUrl)) {
    throw badRequest("Only official https://uoh.edu.sa URLs are permitted");
  }

  const fetched = await fetchUohCalendarPreview(targetUrl, parsedBody.academicYear);
  if (!fetched.ok) {
    return NextResponse.json(
      {
        ok: false,
        sourceUrl: fetched.sourceUrl,
        error: fetched.error,
        rows: [],
        summary: {
          totalParsed: 0,
          academicCount: 0,
          noiseCount: 0,
          newCount: 0,
          updateCount: 0,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const academicYears = [...new Set(fetched.rows.map((r) => r.academicYear))];
  const existing =
    academicYears.length > 0
      ? await prisma.academicCalendarEvent.findMany({
          where: { academicYear: { in: academicYears } },
          select: { academicYear: true, dedupKey: true },
        })
      : [];

  const existingKeys = new Set(existing.map((e) => `${e.academicYear}|${e.dedupKey}`));
  const classified = classifyCalendarImportPreview(fetched.rows, existingKeys);

  return NextResponse.json(
    {
      ok: true,
      sourceUrl: fetched.sourceUrl,
      academicYear: fetched.academicYear,
      rows: classified.rows,
      newCount: classified.newCount,
      updateCount: classified.updateCount,
      summary: {
        ...fetched.summary,
        newCount: classified.newCount,
        updateCount: classified.updateCount,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
