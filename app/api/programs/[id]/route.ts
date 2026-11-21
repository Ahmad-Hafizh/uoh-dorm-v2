import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { conflict, handle, readJson, requireRole } from "@/lib/server/http";
import { toProgramDto, updateProgramSchema } from "@/lib/server/programs";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/programs/{id} — rename, or set `active: false` to stop offering it; students
 * already in it keep it (ADMIN, STAFF).
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await requireRole("ADMIN", "STAFF");
  const data = updateProgramSchema.parse(await readJson(req));
  const program = await prisma.program.update({ where: { id: (await params).id }, data });
  return NextResponse.json(toProgramDto(program));
});

/** DELETE /api/programs/{id} — only while no student is in it; otherwise deactivate (ADMIN, STAFF). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN", "STAFF");
  const { id } = await params;
  const inUse = await prisma.student.count({ where: { programId: id } });
  if (inUse) {
    throw conflict(`${inUse} student(s) are in this program; deactivate it instead`);
  }
  await prisma.program.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
