import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, conflict, handle, notFound, readJson } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { invalidateFormCache } from "@/lib/server/forms";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  await requireScope("forms:manage");
  const { id } = await ctx.params;
  const body = await readJson(req);

  if (typeof body.closed !== "boolean") {
    throw badRequest("closed must be a boolean");
  }

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");
  if (form.draft) throw conflict("Draft forms cannot be closed or reopened");

  const now = new Date();
  const opensLater = form.opensAt !== null && form.opensAt.getTime() > now.getTime();

  await prisma.form.update({
    where: { id },
    data: body.closed
      ? { closesAt: now, ...(opensLater ? { opensAt: null } : {}) }
      : { closesAt: null },
  });

  invalidateFormCache(id);
  return NextResponse.json({
    ok: true,
    closesAt: body.closed ? now.toISOString() : null,
  });
});
