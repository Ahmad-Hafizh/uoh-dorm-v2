import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import { hasAnyScope } from "@/lib/rbac-shared";
import { createCategorySchema, toCategoryDto } from "@/lib/server/complaints";

/** GET /api/complaint-categories — Staff/Admin see all; Students see active only. */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStaff = hasAnyScope(session.user, ["complaints:read", "complaints:manage"]);

  const categories = await prisma.complaintCategory.findMany({
    where: isStaff ? undefined : { isActive: true },
    orderBy: [{ createdAt: "asc" }, { name: "asc" }],
  });

  return NextResponse.json(categories.map(toCategoryDto));
});

/** POST /api/complaint-categories — ADMIN only. */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const parsed = createCategorySchema.parse(await readJson(req));

  const created = await prisma.complaintCategory.create({
    data: {
      name: parsed.name,
      description: parsed.description ?? null,
      isActive: parsed.is_active,
    },
  });

  return NextResponse.json(toCategoryDto(created), { status: 201 });
});
