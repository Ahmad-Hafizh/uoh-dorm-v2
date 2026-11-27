import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, notFound, requireSession } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/announcements/[id]/acknowledge — idempotent acknowledgement by current user. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const { id } = await params;

  const exists = await prisma.announcement.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw notFound("Announcement not found");

  await Promise.all([
    prisma.announcementAcknowledgement.upsert({
      where: { announcementId_userId: { announcementId: id, userId: session.user.id } },
      create: { announcementId: id, userId: session.user.id },
      update: {},
    }),
    prisma.announcementRead.upsert({
      where: { announcementId_userId: { announcementId: id, userId: session.user.id } },
      create: { announcementId: id, userId: session.user.id },
      update: {},
    }),
  ]);

  const count = await prisma.announcementAcknowledgement.count({
    where: { announcementId: id },
  });

  return NextResponse.json({ ok: true, acknowledged_count: count });
});
