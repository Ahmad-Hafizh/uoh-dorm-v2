import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, notFound, readJson, requireRole, requireSession } from "@/lib/server/http";
import { toComplaintDto, updateComplaintSchema } from "@/lib/server/complaints";
import { removeFileIfUnreferenced } from "@/lib/server/files";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/complaints/[id] — Ticket detail + conversation thread (IDOR + internal-note isolated). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";
  const { id } = await params;

  const complaint = await prisma.complaint.findUnique({
    where: { id },
    include: {
      category: { select: { name: true } },
      student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
      assignedTo: { select: { name: true } },
      messages: {
        where: isStaff ? undefined : { isInternalNote: false },
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { name: true, role: true } } },
      },
    },
  });

  // Uniform 404 prevents cross-student ticket ID enumeration.
  if (!complaint || (!isStaff && complaint.studentId !== session.user.id)) {
    throw notFound("Ticket not found");
  }

  return NextResponse.json(toComplaintDto(complaint, isStaff), {
    headers: { "Cache-Control": "no-store" },
  });
});

/**
 * PATCH /api/complaints/[id]
 * - ADMIN / STAFF: update status, priority, and assigned_to_id (validated as active staff/admin).
 * - STUDENT (owner only): may only mark their own open ticket as RESOLVED.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";
  const { id } = await params;

  const existing = await prisma.complaint.findUnique({ where: { id } });
  if (!existing || (!isStaff && existing.studentId !== session.user.id)) {
    throw notFound("Ticket not found");
  }

  const parsed = updateComplaintSchema.parse(await readJson(req));

  if (!isStaff) {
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

  // Staff / Admin path: verify assignee is an active staff/admin account.
  let nextStatus = parsed.status;
  if (parsed.assigned_to_id) {
    const assignee = await prisma.user.findFirst({
      where: {
        id: parsed.assigned_to_id,
        role: { in: ["ADMIN", "STAFF"] },
        OR: [{ banned: false }, { banned: null }],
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
