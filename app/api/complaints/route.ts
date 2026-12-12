import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import { isStaffViewRequested } from "@/lib/server/rbac";
import {
  assertComplaintAttachmentsAllowed,
  createComplaintSchema,
  toComplaintDto,
} from "@/lib/server/complaints";

/** GET /api/complaints — Staff/Admin see all tickets; Students see only their own. */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff = isStaffViewRequested(req, session.user, [
    "complaints:read",
    "complaints:manage",
  ]);

  const complaints = await prisma.complaint.findMany({
    where: isStaff ? undefined : { studentId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true } },
      student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
      assignedTo: { select: { name: true } },
      _count: {
        select: {
          messages: isStaff ? true : { where: { isInternalNote: false } },
        },
      },
    },
  });

  return NextResponse.json(
    complaints.map((c) => toComplaintDto(c, isStaff)),
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** POST /api/complaints — STUDENT creates a new helpdesk ticket. */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const parsed = createComplaintSchema.parse(await readJson(req));

  const [student, category] = await Promise.all([
    prisma.student.findUnique({ where: { userId: session.user.id }, select: { userId: true } }),
    prisma.complaintCategory.findUnique({ where: { id: parsed.category_id } }),
  ]);
  if (!student) throw badRequest("Student profile not found");
  if (!category || !category.isActive) {
    throw badRequest("Selected category is invalid or inactive");
  }

  const uniqueAttachments = [...new Set(parsed.attachments)];
  await assertComplaintAttachmentsAllowed(uniqueAttachments, session.user.id, false);

  // Allocate sequential ticket number atomically from the table's SERIAL sequence.
  const [{ nextval }] = await prisma.$queryRaw<Array<{ nextval: bigint }>>`
    SELECT nextval(pg_get_serial_sequence('"complaint"', 'ticketSeq')) AS nextval
  `;
  const ticketSeq = Number(nextval);
  const ticketNumber = `TKT-${1000 + ticketSeq}`;

  const created = await prisma.complaint.create({
    data: {
      ticketSeq,
      ticketNumber,
      title: parsed.title,
      description: parsed.description,
      locationDetails: parsed.location_details?.trim() || null,
      attachments: uniqueAttachments,
      priority: parsed.priority,
      categoryId: category.id,
      studentId: student.userId,
    },
    include: {
      category: { select: { name: true } },
      student: { select: { roomNumber: true, user: { select: { name: true, email: true } } } },
      assignedTo: { select: { name: true } },
      _count: { select: { messages: { where: { isInternalNote: false } } } },
    },
  });

  return NextResponse.json(toComplaintDto(created, false), { status: 201 });
});
