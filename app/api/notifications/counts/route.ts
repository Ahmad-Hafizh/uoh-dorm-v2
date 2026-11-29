import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";

/**
 * GET /api/notifications/counts — live badge counts for the sidebar.
 * - STUDENT:
 *     - announcements_unread: announcements without an AnnouncementRead row for this user
 *     - forms_unread: published, currently-open forms not yet submitted by this student
 *     - documents_updates: own DocumentRequests processed by staff after documentsLastReadAt
 *     - permissions_updates: own Permissions updated by staff after permissionsLastReadAt
 * - STAFF / ADMIN:
 *     - documents_pending: PENDING DocumentRequests awaiting staff review
 *     - permissions_pending: PENDING Permissions awaiting staff review
 */
export const GET = handle(async () => {
  const session = await requireSession();
  const role = session.user.role;
  const now = new Date();

  if (role === "ADMIN" || role === "STAFF") {
    const [documentsPending, permissionsPending] = await Promise.all([
      prisma.documentRequest.count({ where: { status: "PENDING" } }),
      prisma.permission.count({ where: { status: "PENDING" } }),
    ]);
    return NextResponse.json(
      {
        forms_unread: 0,
        announcements_unread: 0,
        documents_pending: documentsPending,
        permissions_pending: permissionsPending,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { documentsLastReadAt: true, permissionsLastReadAt: true },
  });

  const docsLastRead = user?.documentsLastReadAt ?? null;
  const permsLastRead = user?.permissionsLastReadAt ?? null;

  const [announcementsUnread, formsUnread, documentsUpdates, permissionsUpdates] =
    await Promise.all([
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
      prisma.permission.count({
        where: {
          studentId: session.user.id,
          status: { in: ["APPROVED", "REJECTED", "ACTIVE", "COMPLETED", "CANCELLED"] },
          ...(permsLastRead ? { updatedAt: { gt: permsLastRead } } : {}),
        },
      }),
    ]);

  return NextResponse.json(
    {
      forms_unread: formsUnread,
      announcements_unread: announcementsUnread,
      documents_updates: documentsUpdates,
      permissions_updates: permissionsUpdates,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
