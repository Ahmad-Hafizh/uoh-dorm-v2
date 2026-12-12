import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, conflict, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { requireAnyScope, requireScope } from "@/lib/server/rbac";
import { cleanFieldConfig } from "@/lib/forms/fields";
import { cleanRadius } from "@/lib/forms/geo";
import { cleanSchedule } from "@/lib/forms/schedule";
import { invalidateFormCache, toAdminFormDto } from "@/lib/server/forms";
import { ANNOUNCEMENT_CATEGORIES } from "@/lib/server/announcements";
import type { AnnouncementCategory, Prisma } from "@/prisma/generated/prisma/client";


type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAnyScope("forms:read", "forms:manage");
  const { id } = await ctx.params;

  const form = await prisma.form.findUnique({
    where: { id },
    include: { _count: { select: { submissions: true } } },
  });
  if (!form) throw notFound("Form not found");

  return NextResponse.json(toAdminFormDto(form, form._count.submissions));
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await requireScope("forms:manage");
  const { id } = await ctx.params;
  const body = await readJson(req);

  const existing = await prisma.form.findUnique({
    where: { id },
    include: { _count: { select: { submissions: true } } },
  });
  if (!existing) throw notFound("Form not found");
  if (!existing.draft) {
    throw conflict("Published forms are read-only. Duplicate the form to create a new draft.");
  }

  const title = typeof body.title === "string" ? body.title.trim() : existing.title;
  if (!title || title.length > 120) {
    throw badRequest("Title is required and must be at most 120 characters");
  }

  const description =
    body.description === undefined
      ? existing.description
      : typeof body.description === "string"
        ? body.description.trim().slice(0, 1000) || null
        : null;

  if (body.useLocation !== undefined && typeof body.useLocation !== "boolean") {
    throw badRequest("useLocation must be a boolean");
  }
  const useLocation = body.useLocation ?? existing.useLocation;

  const { latitude, longitude } = body;
  const pointSent = latitude !== undefined || longitude !== undefined;
  const hasPoint =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180;

  let nextLat = existing.latitude;
  let nextLng = existing.longitude;
  if (pointSent) {
    if (latitude === null && longitude === null) {
      nextLat = null;
      nextLng = null;
    } else if (hasPoint) {
      nextLat = latitude as number;
      nextLng = longitude as number;
    } else {
      throw badRequest("Invalid coordinates");
    }
  }
  if (useLocation && (nextLat === null || nextLng === null)) {
    throw badRequest("Location point is required when location check is enabled");
  }

  const fields = body.fields === undefined ? undefined : cleanFieldConfig(body.fields);
  if (fields === null) throw badRequest("Invalid custom fields configuration");

  const radius = body.radius === undefined ? undefined : cleanRadius(body.radius);
  if (radius === null) throw badRequest("Radius must be a whole number between 10 and 1000 meters");

  const schedule =
    body.opensAt === undefined && body.closesAt === undefined
      ? undefined
      : cleanSchedule(body.opensAt ?? null, body.closesAt ?? null);
  if (schedule === null) throw badRequest("Invalid opening hours");

  if (body.onePerDevice !== undefined && typeof body.onePerDevice !== "boolean") {
    throw badRequest("onePerDevice must be a boolean");
  }

  let maxResponses: number | null | undefined = undefined;
  if (body.maxResponses !== undefined) {
    if (body.maxResponses === null || body.maxResponses === "") {
      maxResponses = null;
    } else {
      const n = Number(body.maxResponses);
      if (!Number.isInteger(n) || n < 1 || n > 100_000) {
        throw badRequest("maxResponses must be a whole number between 1 and 100000");
      }
      maxResponses = n;
    }
  }

  if (body.autoAnnounce !== undefined && typeof body.autoAnnounce !== "boolean") {
    throw badRequest("autoAnnounce must be a boolean");
  }

  let announceCategory: AnnouncementCategory | undefined = undefined;
  if (body.announceCategory !== undefined && body.announceCategory !== null) {
    const cat = String(body.announceCategory).toUpperCase() as AnnouncementCategory;
    if (!ANNOUNCEMENT_CATEGORIES.includes(cat)) {
      throw badRequest("Invalid announceCategory");
    }
    announceCategory = cat;
  }

  if (body.allowEditResponse !== undefined && typeof body.allowEditResponse !== "boolean") {
    throw badRequest("allowEditResponse must be a boolean");
  }
  const nextAllowEditResponse = useLocation
    ? false
    : body.allowEditResponse !== undefined
      ? body.allowEditResponse
      : existing.allowEditResponse;

  const updated = await prisma.form.update({
    where: { id },
    data: {
      title,
      description,
      useLocation,
      latitude: nextLat,
      longitude: nextLng,
      ...(radius !== undefined && { radius }),
      ...(schedule && { opensAt: schedule.opensAt, closesAt: schedule.closesAt }),
      ...(body.onePerDevice !== undefined && { onePerDevice: body.onePerDevice }),
      ...(maxResponses !== undefined && { maxResponses }),
      ...(body.autoAnnounce !== undefined && { autoAnnounce: body.autoAnnounce }),
      ...(announceCategory !== undefined && { announceCategory }),
      allowEditResponse: nextAllowEditResponse,
      ...(fields !== undefined && { fields: fields as unknown as Prisma.InputJsonValue }),
    },
  });

  invalidateFormCache(id);
  return NextResponse.json(toAdminFormDto(updated, existing._count.submissions));
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;

  const existing = await prisma.form.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound("Form not found");

  await prisma.form.delete({ where: { id } });
  invalidateFormCache(id);
  return NextResponse.json({ ok: true });
});
