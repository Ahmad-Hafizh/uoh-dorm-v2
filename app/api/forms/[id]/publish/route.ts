import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { conflict, handle, notFound } from "@/lib/server/http";
import { requireScope } from "@/lib/server/rbac";
import { invalidateFormCache } from "@/lib/server/forms";
import { createLinkedFormAnnouncement } from "@/lib/server/announcements";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const session = await requireScope("forms:manage");
  const { id } = await ctx.params;

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");
  if (!form.draft) throw conflict("Form is already published");
  if (form.useLocation && (form.latitude === null || form.longitude === null)) {
    throw conflict("Set a check-in location point before publishing");
  }

  const now = new Date();
  await prisma.form.update({
    where: { id },
    data: { draft: false, publishedAt: now },
  });

  invalidateFormCache(id);

  // Best-effort auto-announcement when enabled on the form.
  if (form.autoAnnounce) {
    await createLinkedFormAnnouncement(form, session.user.id).catch((err) => {
      console.error("[forms/publish] failed to auto-create announcement:", err);
    });
  }

  return NextResponse.json({ ok: true, publishedAt: now.toISOString() });
});
