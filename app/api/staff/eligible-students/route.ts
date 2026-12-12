import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireRole } from "@/lib/server/http";

/**
 * GET /api/staff/eligible-students?q=...
 * Returns up to 20 active STUDENT accounts with no staffScopes yet,
 * so Admins can assign them as Student Assistants (ADMIN only).
 */
export const GET = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const rows = await prisma.user.findMany({
    where: {
      role: "STUDENT",
      NOT: { banned: true },
      staffScopes: { isEmpty: true },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { universityId: { contains: q, mode: "insensitive" } },
              { student: { arabicName: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      universityId: true,
      student: {
        select: {
          arabicName: true,
          roomNumber: true,
          residenceStatus: true,
        },
      },
    },
    orderBy: [{ name: "asc" }],
    take: 20,
  });

  return NextResponse.json(
    rows.map((u) => ({
      id: u.id,
      name: u.name,
      arabicName: u.student?.arabicName ?? null,
      universityId: u.universityId ?? null,
      roomNumber: u.student?.roomNumber ?? null,
      residenceStatus: u.student?.residenceStatus ?? null,
    })),
  );
});
