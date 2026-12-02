import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, requireSession } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/announcements/[id]/seen — marks one announcement as seen for the current user. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const { id } = await params;

  const exists = await prisma.announcement.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw notFound("Announcement not found");

  await prisma.announcementRead.upsert({
    where: { announcementId_userId: { announcementId: id, userId: session.user.id } },
    create: { announcementId: id, userId: session.user.id },
    update: {},
  });

  return NextResponse.json({ ok: true });
});
