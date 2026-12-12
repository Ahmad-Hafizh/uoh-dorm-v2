import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { toAdminFormDto } from "@/lib/server/forms";
import type { Prisma } from "@/prisma/generated/prisma/client";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const session = await requireScope("forms:manage");
  const { id } = await ctx.params;

  let customTitle: string | undefined;
  if (req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    const body = await readJson(req);
    if (typeof body.title === "string" && body.title.trim() && body.title.trim().length <= 120) {
      customTitle = body.title.trim();
    }
  }

  const source = await prisma.form.findUnique({ where: { id } });
  if (!source) throw notFound("Form not found");

  const title = customTitle ?? `${source.title.slice(0, 114)} (Copy)`;

  // Opening hours are intentionally not copied: they usually belong to the original session.
  const copy = await prisma.form.create({
    data: {
      title,
      description: source.description,
      draft: true,
      useLocation: source.useLocation,
      latitude: source.latitude,
      longitude: source.longitude,
      radius: source.radius,
      onePerDevice: source.onePerDevice,
      maxResponses: source.maxResponses,
      autoAnnounce: source.autoAnnounce,
      announceCategory: source.announceCategory,
      allowEditResponse: source.useLocation ? false : source.allowEditResponse,
      fields: (source.fields ?? []) as Prisma.InputJsonValue,
      createdById: session.user.id,
    },
  });

  return NextResponse.json(toAdminFormDto(copy, 0), { status: 201 });
});
