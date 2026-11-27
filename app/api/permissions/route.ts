import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, handle, readJson, requireRole, requireSession } from "@/lib/server/http";
import {
  assertTicketAttachmentAllowed,
  createPermissionSchema,
  parseIsoDateOnly,
  toPermissionDto,
} from "@/lib/server/permissions";

/** GET /api/permissions — Staff/Admin see all leave permissions; Students see only their own. */
export const GET = handle(async () => {
  const session = await requireSession();
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";

  const permissions = await prisma.permission.findMany({
    where: isStaff ? undefined : { studentId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      student: { select: { user: { select: { name: true } } } },
    },
  });

  return NextResponse.json(permissions.map(toPermissionDto), {
    headers: { "Cache-Control": "no-store" },
  });
});

/** POST /api/permissions — STUDENT creates a new leave permission request. */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT");
  const parsed = createPermissionSchema.parse(await readJson(req));

  const student = await prisma.student.findUnique({
    where: { userId: session.user.id },
    select: { userId: true },
  });
  if (!student) throw badRequest("Student profile not found");

  const ticketAttachmentId =
    parsed.permission_type === "VACATION" ? parsed.ticket_attachment_id : null;
  await assertTicketAttachmentAllowed(ticketAttachmentId, session.user.id);

  const startDate = parseIsoDateOnly(parsed.start_date)!;
  const endDate = parseIsoDateOnly(parsed.end_date)!;

  const created = await prisma.permission.create({
    data: {
      studentId: student.userId,
      permissionType: parsed.permission_type,
      destination:
        parsed.permission_type === "OUT_OF_TOWN" || parsed.permission_type === "VACATION"
          ? parsed.destination
          : null,
      transportationMode:
        parsed.permission_type === "OUT_OF_TOWN" ? parsed.transportation_mode : null,
      overnightAddress:
        parsed.permission_type === "OVERNIGHT" ? parsed.overnight_address : null,
      emergencyContact:
        parsed.permission_type === "OVERNIGHT" ? parsed.emergency_contact : null,
      ticketAttachmentId,
      startDate,
      endDate,
      reason: parsed.reason,
    },
    include: {
      student: { select: { user: { select: { name: true } } } },
    },
  });

  return NextResponse.json(toPermissionDto(created), { status: 201 });
});
