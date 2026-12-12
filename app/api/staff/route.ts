import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { STAFF_PRESET_SCOPES } from "@/lib/rbac-shared";
import { conflict, handle, readJson, requireRole } from "@/lib/server/http";
import {
  createStaffSchema,
  resolveStaffScopeWrite,
  staffSelect,
  toStaffDto,
} from "@/lib/server/staff";

/** GET /api/staff — staff/admin accounts and student assistant delegations (ADMIN). */
export const GET = handle(async () => {
  await requireRole("ADMIN");
  const [staffRows, delegationRows] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "STAFF"] } },
      select: staffSelect,
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "STUDENT", staffScopes: { isEmpty: false } },
      select: staffSelect,
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    staff: staffRows.map(toStaffDto),
    delegations: delegationRows.map(toStaffDto),
  });
});

/** POST /api/staff — create an ADMIN or STAFF account through Better Auth's admin API (ADMIN). */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { email, password, name, role, staffScopes, staffTitle } = createStaffSchema.parse(
    await readJson(req),
  );
  if (await prisma.user.findUnique({ where: { email } })) {
    throw conflict("Email already exists");
  }

  const { user } = await auth.api.createUser({
    headers: await headers(),
    body: { email, password, name, role },
  });

  const scopeWrite = resolveStaffScopeWrite(
    role,
    staffScopes ?? (role === "STAFF" ? STAFF_PRESET_SCOPES.MUSYRIF_SAKAN : []),
  );

  // Newly provisioned staff/admin accounts must rotate their admin-set temporary password on first sign-in.
  const created = await prisma.user.update({
    where: { id: user.id },
    data: {
      mustChangePassword: true,
      staffTitle: staffTitle ?? null,
      staffScopes: scopeWrite.staffScopes,
      staffPreset: scopeWrite.staffPreset,
    },
    select: staffSelect,
  });
  return NextResponse.json(toStaffDto(created), { status: 201 });
});
