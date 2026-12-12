import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, conflict, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { cleanRadius } from "@/lib/forms/geo";
import { invalidateFormCache } from "@/lib/server/forms";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  await requireScope("forms:manage");
  const { id } = await ctx.params;
  const body = await readJson(req);

  const useLocation = body.useLocation;
  const radius = body.radius === undefined ? undefined : cleanRadius(body.radius);
  if (useLocation !== undefined && typeof useLocation !== "boolean") {
    throw badRequest("useLocation must be a boolean");
  }

  const { latitude, longitude } = body;
  const pointSent = latitude !== undefined || longitude !== undefined;
  const point =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
      ? { latitude, longitude }
      : null;

  if (pointSent && !point) throw badRequest("Invalid coordinates");
  if (radius === null || (useLocation === undefined && radius === undefined && !point)) {
    throw badRequest("No valid location settings provided");
  }

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");

  if (useLocation && !point && (form.latitude === null || form.longitude === null)) {
    throw conflict("Set a check-in location point before enabling location check");
  }

  const updated = await prisma.form.update({
    where: { id },
    data: {
      ...(useLocation !== undefined && { useLocation }),
      ...(useLocation === true && { allowEditResponse: false }),
      ...(radius !== undefined && { radius }),
      ...(point ?? {}),
    },
  });

  invalidateFormCache(id);
  return NextResponse.json({
    ok: true,
    useLocation: updated.useLocation,
    radius: updated.radius,
    latitude: updated.latitude,
    longitude: updated.longitude,
  });
});
