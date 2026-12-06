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
      student: { select: { roomNumber: true, phone: true, user: { select: { name: true } } } },
    },
  });

  return NextResponse.json(permissions.map(toPermissionDto), {
    headers: { "Cache-Control": "no-store" },
  });
});

/** POST /api/permissions — STUDENT creates own request, or ADMIN/STAFF creates on behalf of a student. */
export const POST = handle(async (req: Request) => {
  const session = await requireRole("STUDENT", "STAFF", "ADMIN");
  const isStaff = session.user.role === "ADMIN" || session.user.role === "STAFF";
  const parsed = createPermissionSchema.parse(await readJson(req));

  const targetStudentId = isStaff ? parsed.student_id : session.user.id;
  if (!targetStudentId) {
    throw badRequest("Student is required");
  }

  const student = await prisma.student.findUnique({
    where: { userId: targetStudentId },
    select: { userId: true },
  });
  if (!student) throw badRequest("Student profile not found");

  const ticketAttachmentId =
    parsed.permission_type === "VACATION" ? parsed.ticket_attachment_id : null;
  await assertTicketAttachmentAllowed(ticketAttachmentId, session.user.id);

  const startDate = parseIsoDateOnly(parsed.start_date)!;
  const endDate = parseIsoDateOnly(parsed.end_date)!;
  const initialStatus = isStaff ? (parsed.status ?? "APPROVED") : "PENDING";
  const now = new Date();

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
      status: initialStatus,
      ...(isStaff
        ? {
            handledById: session.user.id,
            adminNote: parsed.admin_note ?? "",
            requireGeofence: parsed.require_geofence ?? false,
            ...(initialStatus === "ACTIVE" ? { startedAt: now } : {}),
          }
        : {}),
    },
    include: {
      student: { select: { roomNumber: true, phone: true, user: { select: { name: true } } } },
    },
  });

  return NextResponse.json(toPermissionDto(created), { status: 201 });
});
