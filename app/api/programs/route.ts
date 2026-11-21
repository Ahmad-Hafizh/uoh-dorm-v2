import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import { createProgramSchema, toProgramDto } from "@/lib/server/programs";

/** GET /api/programs — all programs, active and inactive (any signed-in user). */
export const GET = handle(async () => {
  await requireSession();
  const rows = await prisma.program.findMany({ orderBy: { nameEn: "asc" } });
  return NextResponse.json(rows.map(toProgramDto));
});

/** POST /api/programs — add a program (ADMIN, STAFF). */
export const POST = handle(async (req: Request) => {
  await requireRole("ADMIN", "STAFF");
  const data = createProgramSchema.parse(await readJson(req));
  const program = await prisma.program.create({ data });
  return NextResponse.json(toProgramDto(program), { status: 201 });
});
