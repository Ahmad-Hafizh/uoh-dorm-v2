import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole, handle } from "@/lib/server/http";

/**
 * GET /api/complaints/assignees — least-privilege list of active ADMIN/STAFF
 * eligible to be assigned to helpdesk tickets (accessible to both ADMIN and STAFF).
 */
export const GET = handle(async () => {
  await requireRole("ADMIN", "STAFF");

  const staff = await prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "STAFF"] },
      OR: [{ banned: false }, { banned: null }],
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
