import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { toSubmissionDto } from "@/lib/server/forms";


type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAnyScope("forms:read", "forms:manage");
  const { id } = await ctx.params;

  const form = await prisma.form.findUnique({ where: { id }, select: { id: true } });
  if (!form) throw notFound("Form not found");

  const rows = await prisma.formSubmission.findMany({
    where: { formId: id },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    include: {
      addedBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json(rows.map(toSubmissionDto));
});
