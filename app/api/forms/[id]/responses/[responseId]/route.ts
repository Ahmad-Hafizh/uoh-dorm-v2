import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound } from "@/lib/server/http";
import { assertNotSelfAction, requireScope } from "@/lib/server/rbac";

type Ctx = { params: Promise<{ id: string; responseId: string }> };

/**
 * DELETE /api/forms/[id]/responses/[responseId] (`forms:manage`)
 * Deletes a single submission scoped to the specified form so the student may submit again.
 */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const session = await requireScope("forms:manage");
  const { id, responseId } = await ctx.params;

  const existing = await prisma.formSubmission.findFirst({
    where: { id: responseId, formId: id },
    select: { id: true, studentId: true },
  });
  if (!existing) {
    throw notFound("Response not found");
  }
  const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
  if (selfBlocked) return selfBlocked;

  await prisma.formSubmission.delete({ where: { id: existing.id } });

  return NextResponse.json({ ok: true, id: responseId });
});
