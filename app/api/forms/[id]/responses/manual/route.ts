import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, conflict, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { cleanSubmission, fieldsOf } from "@/lib/forms/fields";
import { insertManualSubmission, resolveDormStudent } from "@/lib/server/forms";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const session = await requireRole("ADMIN", "STAFF");
  const { id } = await ctx.params;
  const body = await readJson(req);

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");

  const cleaned = cleanSubmission(
    fieldsOf(form),
    { universityId: body.universityId, answers: body.answers },
    { manualMode: true },
  );
  if ("field" in cleaned) {
    throw badRequest(`Invalid field: ${cleaned.field}`);
  }

  const student = await resolveDormStudent(cleaned.universityId);
  if (!student) {
    throw notFound("University ID was not found in dormitory student records");
  }

  const outcome = await insertManualSubmission(form.id, student, cleaned.answers, session.user.id);
  if (outcome === "duplicate") {
    throw conflict("This student has already been recorded on this form");
  }

  return NextResponse.json({ ok: true }, { status: 201 });
});
