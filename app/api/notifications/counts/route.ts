import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";

/**
 * GET /api/notifications/counts — live badge counts for the sidebar.
 * - STUDENT:
 *     - announcements_unread: announcements without an AnnouncementRead row for this user
 *     - forms_unread: published, currently-open forms not yet submitted by this student
 *     - documents_updates: own DocumentRequests processed by staff after documentsLastReadAt
 *     - permissions_updates: 0 (wired when Leave Permissions module is migrated)
 * - STAFF / ADMIN:
 *     - documents_pending: PENDING DocumentRequests awaiting staff review
 *     - permissions_pending: 0 (wired when Leave Permissions module is migrated)
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const role = session.user.role;
  const now = new Date();

  if (role === "ADMIN" || role === "STAFF") {
    const documentsPending = await prisma.documentRequest.count({
      where: { status: "PENDING" },
    });
    return NextResponse.json(
      {
        forms_unread: 0,
        announcements_unread: 0,
        documents_pending: documentsPending,
        permissions_pending: 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { documentsLastReadAt: true },
  });

  const docsLastRead = user?.documentsLastReadAt ?? null;

  const [announcementsUnread, formsUnread, documentsUpdates] = await Promise.all([
    prisma.announcement.count({
      where: {
        reads: { none: { userId: session.user.id } },
      },
    }),
    prisma.form.count({
      where: {
        draft: false,
        AND: [
          { OR: [{ opensAt: null }, { opensAt: { lte: now } }] },
          { OR: [{ closesAt: null }, { closesAt: { gte: now } }] },
        ],
        submissions: {
          none: { studentId: session.user.id },
        },
      },
    }),
    prisma.documentRequest.count({
      where: {
        studentId: session.user.id,
        status: { in: ["APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED"] },
        ...(docsLastRead ? { updatedAt: { gt: docsLastRead } } : {}),
      },
    }),
  ]);

  return NextResponse.json(
    {
      forms_unread: formsUnread,
      announcements_unread: announcementsUnread,
      documents_updates: documentsUpdates,
      permissions_updates: 0,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
