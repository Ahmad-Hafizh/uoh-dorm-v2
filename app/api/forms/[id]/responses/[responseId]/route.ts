import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, requireRole } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string; responseId: string }> };

/**
 * DELETE /api/forms/[id]/responses/[responseId] (ADMIN, STAFF)
 * Deletes a single submission scoped to the specified form so the student may submit again.
 */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await requireRole("ADMIN", "STAFF");
  const { id, responseId } = await ctx.params;

  const deleted = await prisma.formSubmission.deleteMany({
    where: { id: responseId, formId: id },
  });

  if (deleted.count === 0) {
    throw notFound("Response not found");
  }

  return NextResponse.json({ ok: true, id: responseId });
});
