import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, readJson, requireSession } from "@/lib/server/http";

/**
 * POST /api/notifications/mark-read — marks all items of a resource read for the current user.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const body = await readJson(req);
  const resource = typeof body.resource === "string" ? body.resource : "";

  if (resource === "announcements") {
    const unseen = await prisma.announcement.findMany({
      where: { reads: { none: { userId: session.user.id } } },
      select: { id: true },
    });
    if (unseen.length > 0) {
      await prisma.announcementRead.createMany({
        data: unseen.map((a) => ({ announcementId: a.id, userId: session.user.id })),
        skipDuplicates: true,
      });
    }
  }

  return NextResponse.json({ ok: true });
});
