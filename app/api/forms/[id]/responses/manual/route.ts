import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, conflict, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { cleanSubmission, extractFileAnswerIds, fieldsOf } from "@/lib/forms/fields";
import { insertManualSubmission, resolveDormStudent } from "@/lib/server/forms";
import { assertFilesOwnedBy } from "@/lib/server/documents";


type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const session = await requireRole("ADMIN", "STAFF");
  const { id } = await ctx.params;
  const body = await readJson(req);

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) throw notFound("Form not found");

  const customFields = fieldsOf(form);
  const cleaned = cleanSubmission(
    customFields,
    { universityId: body.universityId, answers: body.answers },
    { manualMode: true },
  );
  if ("field" in cleaned) {
    throw badRequest(`Invalid field: ${cleaned.field}`);
  }

  const fileIds = extractFileAnswerIds(customFields, cleaned.answers);
  if (fileIds.length > 0) {
    await assertFilesOwnedBy(fileIds, session.user.id, true);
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
