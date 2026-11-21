import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { conflict, handle, readJson, requireRole } from "@/lib/server/http";
import { createStaffSchema, staffSelect, toStaffDto } from "@/lib/server/staff";

/** GET /api/staff — admins and staff, never students (ADMIN). */
export const GET = handle(async () => {
  await requireRole("ADMIN");
  const rows = await prisma.user.findMany({
    where: { role: { not: "STUDENT" } },
    select: staffSelect,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(rows.map(toStaffDto));
});

/** POST /api/staff — create an ADMIN or STAFF account through Better Auth's admin API (ADMIN). */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { email, password, name, role } = createStaffSchema.parse(await readJson(req));
  if (await prisma.user.findUnique({ where: { email: email.toLowerCase() } })) {
    throw conflict("Email already exists");
  }

  const { user } = await auth.api.createUser({
    headers: await headers(),
    body: { email, password, name, role },
  });
  const created = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: staffSelect,
  });
  return NextResponse.json(toStaffDto(created), { status: 201 });
});
