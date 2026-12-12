import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import {
  resolveStaffScopeWrite,
  staffSelect,
  toStaffDto,
  updateDelegationSchema,
} from "@/lib/server/staff";

type Ctx = { params: Promise<{ userId: string }> };

async function findDelegatedStudent(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: staffSelect,
  });
  if (!user || user.role !== "STUDENT") {
    throw notFound("Student assistant delegation not found");
  }
  return user;
}

/** PATCH /api/staff/delegations/[userId] — update a student assistant's scopes/title without changing role (ADMIN). */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { userId } = await params;
  const target = await findDelegatedStudent(userId);
  const { staffScopes, staffTitle } = updateDelegationSchema.parse(await readJson(req));

  const data: {
    staffScopes?: string[];
    staffPreset?: string | null;
    staffTitle?: string | null;
  } = {};

  if (staffScopes !== undefined) {
    const resolved = resolveStaffScopeWrite("STUDENT", staffScopes);
    if (resolved.staffScopes.length === 0) {
      throw badRequest("At least one valid scope must be selected");
    }
    data.staffScopes = resolved.staffScopes;
    data.staffPreset = resolved.staffPreset;
  }

  if (staffTitle !== undefined && staffTitle !== target.staffTitle) {
    data.staffTitle = staffTitle;
  }

  const updated =
    Object.keys(data).length > 0
      ? await prisma.user.update({ where: { id: target.id }, data, select: staffSelect })
      : target;

  return NextResponse.json(toStaffDto(updated));
});

/** DELETE /api/staff/delegations/[userId] — revoke staff access only; student user & profile stay intact (ADMIN). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { userId } = await params;
  const target = await findDelegatedStudent(userId);

  await prisma.user.update({
    where: { id: target.id },
    data: {
      staffScopes: [],
      staffPreset: null,
      staffTitle: null,
    },
  });

  return NextResponse.json({ ok: true });
});
