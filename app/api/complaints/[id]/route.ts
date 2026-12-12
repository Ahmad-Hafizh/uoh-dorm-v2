import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, notFound, readJson, requireRole, requireSession } from "@/lib/server/http";
import { hasAnyScope, hasScope, isAdminRole } from "@/lib/rbac-shared";
import { assertNotSelfAction } from "@/lib/server/rbac";
import { toComplaintDto, updateComplaintSchema } from "@/lib/server/complaints";
import { removeFileIfUnreferenced } from "@/lib/server/files";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/complaints/[id] — Ticket detail + conversation thread (IDOR + internal-note isolated). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canReadComplaints = hasAnyScope(session.user, ["complaints:read", "complaints:manage"]);
  const { id } = await params;

  const complaint = await prisma.complaint.findUnique({
    where: { id },
    include: {
      category: { select: { name: true } },
      student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
      assignedTo: { select: { name: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { name: true, role: true } } },
      },
    },
  });

  // Uniform 404 prevents cross-student ticket ID enumeration.
  if (!complaint || (!canReadComplaints && complaint.studentId !== session.user.id)) {
    throw notFound("Ticket not found");
  }

  // Never expose internal staff notes on a non-ADMIN user's own ticket.
  const canViewInternalNotes =
    isAdminRole(session.user) ||
    (canReadComplaints && complaint.studentId !== session.user.id);

  const scopedComplaint = canViewInternalNotes
    ? complaint
    : {
        ...complaint,
        messages: complaint.messages.filter((m) => !m.isInternalNote),
      };

  return NextResponse.json(toComplaintDto(scopedComplaint, canViewInternalNotes), {
    headers: { "Cache-Control": "no-store" },
  });
});

/**
 * PATCH /api/complaints/[id]
 * - Staff with `complaints:manage` (non-self): update status, priority, and assigned_to_id.
 * - STUDENT (owner only): may only mark their own open ticket as RESOLVED.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canManage = hasScope(session.user, "complaints:manage");
  const { id } = await params;

  const existing = await prisma.complaint.findUnique({ where: { id } });
  const isOwner = existing?.studentId === session.user.id;
  if (!existing || (!canManage && !isOwner)) {
    throw notFound("Ticket not found");
  }

  const parsed = updateComplaintSchema.parse(await readJson(req));
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const hasStaffTriageFields =
    parsed.priority !== undefined ||
    parsed.assigned_to_id !== undefined ||
    (parsed.status !== undefined && parsed.status !== "RESOLVED");

  const isStaffAction = !isOwner || viewStaff || hasStaffTriageFields;

  if (isStaffAction) {
    if (!canManage) {
      throw forbidden("Insufficient permissions to manage complaints");
    }
    const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
    if (selfBlocked) return selfBlocked;
  }

  if (!isStaffAction) {
    // Students can only confirm resolution on their own non-rejected ticket.
    if (
      parsed.status !== "RESOLVED" ||
      parsed.priority !== undefined ||
      parsed.assigned_to_id !== undefined
    ) {
      throw forbidden("Students can only mark their own ticket as resolved");
    }
    if (existing.status === "REJECTED") {
      throw badRequest("Rejected tickets cannot be marked as resolved");
    }
    const updated = await prisma.complaint.update({
      where: { id },
      data: { status: "RESOLVED" },
      include: {
        category: { select: { name: true } },
        student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
        assignedTo: { select: { name: true } },
        _count: { select: { messages: { where: { isInternalNote: false } } } },
      },
    });
    return NextResponse.json(toComplaintDto(updated, false));
  }

  // Staff / Admin path: verify assignee is active and holds ADMIN role or `complaints:manage`.
  let nextStatus = parsed.status;
  if (parsed.assigned_to_id) {
    const assignee = await prisma.user.findFirst({
      where: {
        id: parsed.assigned_to_id,
        AND: [
          { OR: [{ role: "ADMIN" }, { staffScopes: { has: "complaints:manage" } }] },
          { OR: [{ banned: false }, { banned: null }] },
        ],
      },
      select: { id: true },
    });
    if (!assignee) {
      throw badRequest("Assigned staff member not found");
    }
    if (!nextStatus && existing.status === "PENDING") {
      nextStatus = "ASSIGNED";
    }
  }

  const updated = await prisma.complaint.update({
    where: { id },
    data: {
      ...(nextStatus !== undefined && { status: nextStatus }),
      ...(parsed.priority !== undefined && { priority: parsed.priority }),
      ...(parsed.assigned_to_id !== undefined && { assignedToId: parsed.assigned_to_id }),
    },
    include: {
      category: { select: { name: true } },
      student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
      assignedTo: { select: { name: true } },
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json(toComplaintDto(updated, true));
});

/**
 * DELETE /api/complaints/[id] — Permanently remove a ticket and its messages (ADMIN only).
 * Cleans up any attachment FileRecords (and backing storage blobs) that are no longer referenced.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;

  const existing = await prisma.complaint.findUnique({
    where: { id },
    select: {
      id: true,
      attachments: true,
      messages: { select: { attachments: true } },
    },
  });
  if (!existing) throw notFound("Ticket not found");

  const attachmentIds = [
    ...new Set([
      ...(existing.attachments ?? []),
      ...existing.messages.flatMap((m) => m.attachments ?? []),
    ]),
  ];

  await prisma.complaint.delete({ where: { id: existing.id } });

  if (attachmentIds.length > 0) {
    await Promise.all(attachmentIds.map((fid) => removeFileIfUnreferenced(fid)));
  }

  return NextResponse.json({ ok: true });
});
