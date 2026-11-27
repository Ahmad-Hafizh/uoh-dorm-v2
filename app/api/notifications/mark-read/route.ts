import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { handle, readJson, requireSession } from "@/lib/server/http";

const markReadSchema = z.object({
  resource: z.enum(["announcements", "documents", "permissions"]),
});

/**
 * POST /api/notifications/mark-read — marks a resource as read for the current user.
 * Updates the user's read cursor timestamp and, for announcements, creates AnnouncementRead
 * rows for all currently unseen announcements.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const { resource } = markReadSchema.parse(await readJson(req));
  const now = new Date();

  if (resource === "announcements") {
    const unseen = await prisma.announcement.findMany({
      where: { reads: { none: { userId: session.user.id } } },
      select: { id: true },
    });
    await Promise.all([
      unseen.length > 0
        ? prisma.announcementRead.createMany({
            data: unseen.map((a) => ({ announcementId: a.id, userId: session.user.id })),
            skipDuplicates: true,
          })
        : Promise.resolve(),
      prisma.user.update({
        where: { id: session.user.id },
        data: { announcementsLastReadAt: now },
      }),
    ]);
  } else if (resource === "documents") {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { documentsLastReadAt: now },
    });
  } else if (resource === "permissions") {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { permissionsLastReadAt: now },
    });
  }

  return NextResponse.json({ ok: true });
});
