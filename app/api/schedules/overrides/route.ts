import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  badRequest,
  conflict,
  handle,
  readJson,
  requireSession,
} from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import {
  getRiyadhDateRange,
  normalizeBuildingKey,
} from "@/lib/schedule/analytics-validation";
import { createCampusOverrideSchema } from "@/lib/schedule/validation";
import {
  readTermIdParam,
  resolveOptionalTerm,
  toAcademicTermDto,
  toCampusOverrideDto,
} from "@/lib/server/schedules";
import type { Prisma } from "@/prisma/generated/prisma/client";

/**
 * GET /api/schedules/overrides — list campus-wide or per-building day overrides (`Ta'liq Dirosah`).
 * Allowed for all authenticated users (ADMIN, STAFF, STUDENT).
 * Optional filters: `?termId=...&from=YYYY-MM-DD&to=YYYY-MM-DD`.
 */
export const GET = handle(async (req: Request) => {
  await requireSession();

  const url = new URL(req.url);
  const termIdParam = readTermIdParam(req);
  const fromParam = url.searchParams.get("from")?.trim() || null;
  const toParam = url.searchParams.get("to")?.trim() || null;

  const { targetTerm } = await resolveOptionalTerm(termIdParam);
  if (!targetTerm) {
    return NextResponse.json({ term: null, overrides: [] });
  }

  const dateFilter: Prisma.DateTimeFilter = {};
  if (fromParam) {
    const parsedFrom = getRiyadhDateRange(fromParam);
    if (!parsedFrom) {
      throw badRequest("from: must be a valid calendar date in YYYY-MM-DD format");
    }
    dateFilter.gte = parsedFrom.dateOnlyUtc;
  }
  if (toParam) {
    const parsedTo = getRiyadhDateRange(toParam);
    if (!parsedTo) {
      throw badRequest("to: must be a valid calendar date in YYYY-MM-DD format");
    }
    dateFilter.lte = parsedTo.dateOnlyUtc;
  }

  const where: Prisma.CampusDayOverrideWhereInput = {
    termId: targetTerm.id,
    ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
  };

  const rows = await prisma.campusDayOverride.findMany({
    where,
    include: {
      createdBy: { select: { id: true, name: true } },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({
    term: toAcademicTermDto(targetTerm),
    overrides: rows.map(toCampusOverrideDto),
  });
});

/**
 * POST /api/schedules/overrides — create a campus-wide or building-specific suspension / online-only override
 * (`Ta'liq Dirosah`). ADMIN & STAFF only.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireScope("transport:manage");
  const input = createCampusOverrideSchema.parse(await readJson(req));

  const { targetTerm } = await resolveOptionalTerm(input.termId ?? null);
  if (!targetTerm) {
    throw badRequest("No active academic term is configured");
  }

  const dateRange = getRiyadhDateRange(input.date);
  if (!dateRange) {
    throw badRequest("date: must be a valid calendar date in YYYY-MM-DD format");
  }

  const normalizedBuilding = input.building ? normalizeBuildingKey(input.building) : null;

  const existingSameDate = await prisma.campusDayOverride.findMany({
    where: {
      termId: targetTerm.id,
      date: dateRange.dateOnlyUtc,
    },
    select: { id: true, building: true },
  });

  const duplicate = existingSameDate.some((row) => {
    const rowKey = row.building ? normalizeBuildingKey(row.building) : null;
    return rowKey === normalizedBuilding;
  });

  if (duplicate) {
    throw conflict(
      "A campus day override already exists for this date and building scope",
    );
  }

  const created = await prisma.campusDayOverride.create({
    data: {
      termId: targetTerm.id,
      date: dateRange.dateOnlyUtc,
      type: input.type,
      building: input.building ?? null,
      titleEn: input.titleEn,
      titleAr: input.titleAr,
      notes: input.notes ?? null,
      createdById: session.user.id,
    },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ override: toCampusOverrideDto(created) }, { status: 201 });
});
