import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import { hasScope, isAdminRole } from "@/lib/rbac-shared";
import { assertNotSelfAction } from "@/lib/server/rbac";
import {
  assertComplaintAttachmentsAllowed,
  createMessageSchema,
  toMessageDto,
} from "@/lib/server/complaints";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/complaints/[id]/messages — Post a reply (or staff-only internal note).
 * Students can only reply on their own ticket, and `is_internal_note` is forced false server-side.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canManage = hasScope(session.user, "complaints:manage");
  const { id } = await params;

  const complaint = await prisma.complaint.findUnique({
    where: { id },
    select: { id: true, studentId: true, status: true },
  });
  const isOwner = complaint?.studentId === session.user.id;
  if (!complaint || (!canManage && !isOwner)) {
    throw notFound("Ticket not found");
  }

  const parsed = createMessageSchema.parse(await readJson(req));
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";

  // Block non-ADMIN staff/hybrid from posting staff replies or internal notes on their own ticket.
  if (isOwner && !isAdminRole(session.user) && (parsed.is_internal_note || viewStaff)) {
    const selfBlocked = assertNotSelfAction(session.user, complaint.studentId);
    if (selfBlocked) return selfBlocked;
  }

  const isStaffReply = canManage && (isAdminRole(session.user) || !isOwner);
  if (!isOwner && !isStaffReply) {
    throw forbidden("Insufficient permissions");
  }

  const uniqueAttachments = [...new Set(parsed.attachments)];
  await assertComplaintAttachmentsAllowed(uniqueAttachments, session.user.id, isStaffReply);

  const isInternalNote = isStaffReply ? parsed.is_internal_note : false;
  const shouldAutoStart = isStaffReply && !isInternalNote && complaint.status === "PENDING";

  const [created] = await prisma.$transaction([
    prisma.complaintMessage.create({
      data: {
        complaintId: complaint.id,
        senderId: session.user.id,
        message: parsed.message,
        attachments: uniqueAttachments,
        isInternalNote,
      },
      include: { sender: { select: { name: true, role: true } } },
    }),
    prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        updatedAt: new Date(),
        ...(shouldAutoStart ? { status: "IN_PROGRESS" } : {}),
      },
    }),
  ]);

  return NextResponse.json(toMessageDto(created), { status: 201 });
});
