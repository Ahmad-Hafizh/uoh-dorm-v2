import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";

/**
 * GET /api/notifications/counts — live badge counts for the sidebar.
 * - STUDENT: unseen announcements + open published forms not yet submitted.
 * - STAFF / ADMIN: pending document requests.
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const role = session.user.role;
  const now = new Date();

  if (role === "ADMIN" || role === "STAFF") {
    const documentsPending = await prisma.documentRequest.count({
      where: { status: "PENDING" },
    });
    return NextResponse.json({
      forms_unread: 0,
      announcements_unread: 0,
      documents_pending: documentsPending,
      permissions_pending: 0,
    });
  }

  const [announcementsUnread, formsUnread] = await Promise.all([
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
  ]);

  return NextResponse.json({
    forms_unread: formsUnread,
    announcements_unread: announcementsUnread,
    documents_updates: 0,
    permissions_updates: 0,
  });
});
