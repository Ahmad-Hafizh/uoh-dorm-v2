import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/http";
import { STAFF_SCOPES, hasAnyScope } from "@/lib/rbac-shared";
import { isStaffViewRequested } from "@/lib/server/rbac";

/**
 * GET /api/notifications/counts — live badge counts for the sidebar.
 * Supports `?view=staff` for Hybrid Student Staff Desk mode, counting pending queues
 * ONLY for modules covered by `user.staffScopes`.
 */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const now = new Date();
  const isStaffView = isStaffViewRequested(req, session.user, [...STAFF_SCOPES]);

  if (isStaffView) {
    const canDocs = hasAnyScope(session.user, [
      "documents:read",
      "documents:process",
      "documents:export",
    ]);
    const canPerms = hasAnyScope(session.user, ["permissions:read", "permissions:approve"]);

    const [documentsPending, permissionsPending] = await Promise.all([
      canDocs ? prisma.documentRequest.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
      canPerms ? prisma.permission.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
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
