import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";
import { buildSubmissionsCsv, buildSubmissionsXlsx } from "@/lib/server/forms";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  await requireAnyScope("forms:read", "forms:manage");
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  const rtl = url.searchParams.get("lang") === "ar";

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");

  const rows = await prisma.formSubmission.findMany({
    where: { formId: id },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    include: {
      addedBy: { select: { name: true, email: true } },
    },
  });

  if (format === "xlsx") {
    return buildSubmissionsXlsx(form, rows, rtl);
  }
  return buildSubmissionsCsv(form, rows);
});
