import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle } from "@/lib/server/http";
import { requireAnyScope } from "@/lib/server/rbac";

/**
 * GET /api/complaints/assignees — least-privilege list of active users eligible to be assigned
 * to helpdesk tickets (ADMIN or any active user holding `complaints:manage`).
 */
export const GET = handle(async () => {
  await requireAnyScope("complaints:read", "complaints:manage");

  const staff = await prisma.user.findMany({
    where: {
      AND: [
        { OR: [{ role: "ADMIN" }, { staffScopes: { has: "complaints:manage" } }] },
        { OR: [{ banned: false }, { banned: null }] },
      ],
    },
    select: { id: true, name: true, role: true },
    orderBy: [{ name: "asc" }],
  });

  return NextResponse.json(
    staff.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role.toLowerCase(),
    })),
  );
});
