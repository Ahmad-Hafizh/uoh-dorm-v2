import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { badRequest, forbidden, handle, notFound, readJson, requireSession } from "@/lib/server/http";
import { hasAnyScope, hasScope } from "@/lib/rbac-shared";
import { assertNotSelfAction } from "@/lib/server/rbac";
import { removeFileIfUnreferenced } from "@/lib/server/files";
import {
  assertTicketAttachmentAllowed,
  createPermissionSchema,
  formatIsoDateOnly,
  getGeofenceSettings,
  haversineMeters,
  isPast24HoursSinceStart,
  parseIsoDateOnly,
  staffUpdatePermissionSchema,
  studentStatusUpdateSchema,
  todayInRiyadhIso,
  toPermissionDto,
} from "@/lib/server/permissions";

type Ctx = { params: Promise<{ id: string }> };

const permissionInclude = {
  student: { select: { roomNumber: true, phone: true, user: { select: { name: true } } } },
} as const;

/** GET /api/permissions/[id] — Single leave permission (IDOR-protected). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canRead = hasAnyScope(session.user, ["permissions:read", "permissions:approve"]);
  const { id } = await params;

  const perm = await prisma.permission.findUnique({
    where: { id },
    include: permissionInclude,
  });
  if (!perm || (!canRead && perm.studentId !== session.user.id)) {
    throw notFound("Permission not found");
  }

  return NextResponse.json(toPermissionDto(perm), {
    headers: { "Cache-Control": "no-store" },
  });
});

/**
 * PATCH /api/permissions/[id]
 * - ADMIN / STAFF: update status and/or admin_note.
 * - STUDENT (owner only):
 *   1. Edit fields while status === PENDING (cannot set status or admin_note).
 *   2. Cancel while status ∈ {PENDING, APPROVED} -> CANCELLED.
 *   3. Start journey while status === APPROVED and start_date reached -> ACTIVE.
 *   4. Return ("I Have Returned") while status === ACTIVE (or auto-started >24h) -> COMPLETED,
 *      with server-side GPS Haversine verification when geofencing is enabled.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const canApprove = hasScope(session.user, "permissions:approve");
  const { id } = await params;

  const existing = await prisma.permission.findUnique({ where: { id } });
  const isOwner = existing?.studentId === session.user.id;
  // Uniform 404 prevents cross-student permission ID enumeration.
  if (!existing || (!canApprove && !isOwner)) {
    throw notFound("Permission not found");
  }

  const rawBody = await readJson(req);
  const viewStaff = (new URL(req.url).searchParams.get("view") ?? "").toLowerCase() === "staff";
  const rawStatus = typeof rawBody.status === "string" ? rawBody.status.toUpperCase() : "";
  const isStaffOnlyField =
    "admin_note" in rawBody || "require_geofence" in rawBody || "student_id" in rawBody;
  const isStaffOnlyStatus = rawStatus === "APPROVED" || rawStatus === "REJECTED";
  const isStaffAction = !isOwner || viewStaff || isStaffOnlyField || isStaffOnlyStatus;

  if (isStaffAction) {
    if (!canApprove) {
      throw forbidden("Insufficient permissions to approve or modify permissions");
    }
    const selfBlocked = assertNotSelfAction(session.user, existing.studentId);
    if (selfBlocked) return selfBlocked;
  }

  if (isStaffAction) {
    const parsed = staffUpdatePermissionSchema.parse(rawBody);
    const now = new Date();
    const updated = await prisma.permission.update({
      where: { id },
      data: {
        ...(parsed.status !== undefined && { status: parsed.status }),
        ...(parsed.admin_note !== undefined && { adminNote: parsed.admin_note }),
        ...(parsed.require_geofence !== undefined && {
          requireGeofence: parsed.require_geofence,
        }),
        handledById: session.user.id,
        ...(parsed.status === "ACTIVE" && !existing.startedAt ? { startedAt: now } : {}),
        ...(parsed.status === "COMPLETED" && !existing.returnedAt ? { returnedAt: now } : {}),
      },
      include: permissionInclude,
    });
    return NextResponse.json(toPermissionDto(updated));
  }

  // ── Student owner path ──
  const now = new Date();

  // Case A: Student status transition (Start Journey / Return / Cancel)
  if ("status" in rawBody && rawBody.status !== undefined) {
    const parsed = studentStatusUpdateSchema.parse(rawBody);

    if (parsed.status === "CANCELLED") {
      if (existing.status !== "PENDING" && existing.status !== "APPROVED") {
        throw badRequest("Only pending or approved permissions can be cancelled");
      }
      const [updated] = await prisma.$transaction([
        prisma.permission.update({
          where: { id },
          data: {
            status: "CANCELLED",
            adminNote: "Trip cancelled by student",
            updatedAt: now,
          },
          include: permissionInclude,
        }),
        prisma.user.update({
          where: { id: session.user.id },
          data: { permissionsLastReadAt: now },
        }),
      ]);
      return NextResponse.json(toPermissionDto(updated));
    }

    if (parsed.status === "ACTIVE") {
      if (existing.status !== "APPROVED") {
        throw badRequest("Only approved permissions can be started");
      }
      const startIso = formatIsoDateOnly(existing.startDate);
      if (startIso > todayInRiyadhIso()) {
        throw badRequest("Cannot start journey before the scheduled start date");
      }
      const [updated] = await prisma.$transaction([
        prisma.permission.update({
          where: { id },
          data: {
            status: "ACTIVE",
            startedAt: now,
            updatedAt: now,
          },
          include: permissionInclude,
        }),
        prisma.user.update({
          where: { id: session.user.id },
          data: { permissionsLastReadAt: now },
        }),
      ]);
      return NextResponse.json(toPermissionDto(updated));
    }

    if (parsed.status === "COMPLETED") {
      const canComplete =
        existing.status === "ACTIVE" ||
        (existing.status === "APPROVED" && isPast24HoursSinceStart(existing.startDate));
      if (!canComplete) {
        throw badRequest("Only an active journey can be marked as returned");
      }

      // Enforce geofence server-side so GPS checks cannot be bypassed via direct API calls.
      const geo = await getGeofenceSettings();
      let returnLatitude: number | null = parsed.latitude ?? null;
      let returnLongitude: number | null = parsed.longitude ?? null;
      let returnDistanceMeters: number | null = null;

      if (geo.enabled && existing.requireGeofence) {
        if (parsed.latitude === undefined || parsed.longitude === undefined) {
          throw badRequest("GPS coordinates are required to confirm return inside the dormitory geofence");
        }
        const serverDist = haversineMeters(
          parsed.latitude,
          parsed.longitude,
          geo.latitude,
          geo.longitude,
        );
        if (serverDist > geo.radius_meters) {
          throw badRequest(
            `You are outside the allowed dormitory radius (${serverDist}m away; maximum allowed is ${geo.radius_meters}m)`,
          );
        }
        returnLatitude = parsed.latitude;
        returnLongitude = parsed.longitude;
        returnDistanceMeters = serverDist;
      }

      const [updated] = await prisma.$transaction([
        prisma.permission.update({
          where: { id },
          data: {
            status: "COMPLETED",
            startedAt: existing.startedAt ?? now,
            returnedAt: now,
            returnLatitude,
            returnLongitude,
            returnDistanceMeters,
            updatedAt: now,
          },
          include: permissionInclude,
        }),
        prisma.user.update({
          where: { id: session.user.id },
          data: { permissionsLastReadAt: now },
        }),
      ]);
      return NextResponse.json(toPermissionDto(updated));
    }

    throw forbidden("Unsupported status transition");
  }

  // Case B: Student editing their own PENDING permission details
  if (existing.status !== "PENDING") {
    throw forbidden("Only pending permissions can be edited");
  }
  if ("admin_note" in rawBody || "require_geofence" in rawBody || "student_id" in rawBody) {
    throw forbidden("Students cannot modify admin-managed fields");
  }

  const parsed = createPermissionSchema.parse(rawBody);
  const nextTicketId =
    parsed.permission_type === "VACATION" ? parsed.ticket_attachment_id : null;
  await assertTicketAttachmentAllowed(nextTicketId, session.user.id);

  const oldTicketId = existing.ticketAttachmentId;
  const updated = await prisma.permission.update({
    where: { id },
    data: {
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
      ticketAttachmentId: nextTicketId,
      startDate: parseIsoDateOnly(parsed.start_date)!,
      endDate: parseIsoDateOnly(parsed.end_date)!,
      reason: parsed.reason,
    },
    include: permissionInclude,
  });

  if (oldTicketId && oldTicketId !== nextTicketId) {
    void removeFileIfUnreferenced(oldTicketId);
  }

  return NextResponse.json(toPermissionDto(updated));
});
