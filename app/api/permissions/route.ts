import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, readJson, requireSession } from "@/lib/server/http";
import { hasScope } from "@/lib/rbac-shared";
import { assertNotSelfAction, isStaffViewRequested } from "@/lib/server/rbac";
import {
  assertTicketAttachmentAllowed,
  createPermissionSchema,
  parseIsoDateOnly,
  toPermissionDto,
} from "@/lib/server/permissions";

/** GET /api/permissions — Staff/Admin with permissions scope see all; Students see only their own. */
export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const isStaff = isStaffViewRequested(req, session.user, [
    "permissions:read",
    "permissions:approve",
  ]);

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

/** POST /api/permissions — STUDENT creates own request, or staff with `permissions:approve` creates on behalf of another student. */
export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  const parsed = createPermissionSchema.parse(await readJson(req));
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const hasStaffFields =
    Boolean(parsed.student_id) ||
    parsed.status !== undefined ||
    parsed.admin_note !== undefined ||
    parsed.require_geofence !== undefined;
  const isStaffAction =
    session.user.role !== "STUDENT" || viewStaff || hasStaffFields;

  if (isStaffAction && !hasScope(session.user, "permissions:approve")) {
    throw forbidden("Insufficient permissions");
  }

  const targetStudentId = isStaffAction ? parsed.student_id : session.user.id;
  if (!targetStudentId) {
    throw badRequest("Student is required");
  }

  if (isStaffAction) {
    const selfBlocked = assertNotSelfAction(session.user, targetStudentId);
    if (selfBlocked) return selfBlocked;
  }

  const isStaff = isStaffAction;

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
