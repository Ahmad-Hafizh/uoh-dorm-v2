import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import {
  createDelegationSchema,
  resolveStaffScopeWrite,
  staffSelect,
  toStaffDto,
} from "@/lib/server/staff";

/** POST /api/staff/delegations — grant hybrid staffScopes to an active STUDENT account without changing role (ADMIN). */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { userId, staffScopes, staffTitle } = createDelegationSchema.parse(await readJson(req));

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, banned: true },
  });
  if (!target || target.role !== "STUDENT") {
    throw notFound("Student account not found");
  }
  if (target.banned) {
    throw badRequest("Suspended accounts cannot be assigned staff scopes");
  }

  const resolved = resolveStaffScopeWrite("STUDENT", staffScopes);
  if (resolved.staffScopes.length === 0) {
    throw badRequest("At least one valid scope must be selected");
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      staffScopes: resolved.staffScopes,
      staffPreset: resolved.staffPreset,
      staffTitle: staffTitle ?? null,
    },
    select: staffSelect,
  });

  return NextResponse.json(toStaffDto(updated), { status: 201 });
});
