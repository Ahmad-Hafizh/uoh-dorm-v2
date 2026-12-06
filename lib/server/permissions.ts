import { z } from "zod";
import prisma from "@/lib/prisma";
import { badRequest } from "@/lib/server/http";
import type { Permission } from "@/prisma/generated/prisma/client";

export interface GeofenceSettingsDto {
  enabled: boolean;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

export interface PermissionSettingsDto {
  default_approval_note: string;
}

export const DEFAULT_APPROVAL_NOTE =
  "Permission approved. Wishing you a safe trip and a safe return, fee amani Allah.";

export const DEFAULT_GEOFENCE: GeofenceSettingsDto = {
  enabled: true,
  name: "University of Hail Student Housing",
  latitude: 27.545,
  longitude: 41.71,
  radius_meters: 500,
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FILE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function parseIsoDateOnly(value: string): Date | null {
  if (!DATE_RE.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Current YYYY-MM-DD in Asia/Riyadh (UTC+3), matching University of Hail local time. */
export function todayInRiyadhIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** True once 24 hours have passed since start_date 00:00 Asia/Riyadh (auto-started trip). */
export function isPast24HoursSinceStart(startDate: Date): boolean {
  const iso = formatIsoDateOnly(startDate);
  const startMs = new Date(`${iso}T00:00:00+03:00`).getTime();
  return !Number.isNaN(startMs) && Date.now() - startMs >= 24 * 60 * 60 * 1000;
}

/** Authoritative server-side Haversine distance in meters. */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const dateStringSchema = z
  .string()
  .trim()
  .refine((v) => parseIsoDateOnly(v) !== null, "Must be a valid YYYY-MM-DD date");

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalFileId = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || FILE_ID_RE.test(v), "Invalid attachment file ID");

export const createPermissionSchema = z
  .object({
    permission_type: z.enum(["OUT_OF_TOWN", "OVERNIGHT", "VACATION"]),
    start_date: dateStringSchema,
    end_date: dateStringSchema,
    reason: z.string().trim().min(1, "Reason is required").max(2000),
    destination: optionalTrimmed(200),
    transportation_mode: z
      .enum(["bus", "train", "flight", "car", ""])
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    overnight_address: optionalTrimmed(300),
    emergency_contact: optionalTrimmed(100),
    ticket_attachment_id: optionalFileId,
    // Staff/Admin-only fields (ignored for STUDENT callers on the server)
    student_id: optionalTrimmed(128),
    status: z.enum(["PENDING", "APPROVED", "ACTIVE"]).optional(),
    admin_note: optionalTrimmed(1000),
    require_geofence: z.boolean().optional(),
  })
  .refine((d) => d.end_date >= d.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  })
  .refine((d) => d.permission_type !== "OUT_OF_TOWN" || !!d.destination, {
    message: "Destination is required for out of town trips",
    path: ["destination"],
  })
  .refine((d) => d.permission_type !== "OVERNIGHT" || !!d.overnight_address, {
    message: "Overnight address is required",
    path: ["overnight_address"],
  });

export const staffUpdatePermissionSchema = z
  .object({
    status: z
      .enum(["PENDING", "APPROVED", "ACTIVE", "COMPLETED", "REJECTED", "CANCELLED"])
      .optional(),
    admin_note: z.string().trim().max(1000).optional(),
    require_geofence: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.status !== undefined ||
      d.admin_note !== undefined ||
      d.require_geofence !== undefined,
    {
      message: "No fields provided to update",
    },
  );

export const studentStatusUpdateSchema = z.object({
  status: z.enum(["ACTIVE", "COMPLETED", "CANCELLED"]),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  // Accepted for UI compatibility only; never trusted server-side.
  distance_meters: z.number().finite().optional(),
  admin_note: z.string().max(200).optional(),
});

export const geofenceSettingsSchema = z.object({
  enabled: z.boolean(),
  name: z.string().trim().min(1, "Dorm location name is required").max(150),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radius_meters: z.number().int().min(50).max(5000),
});

export const permissionSettingsSchema = z.object({
  default_approval_note: z.string().trim().max(1000),
});

/**
 * Verifies a student-uploaded ticket attachment FileRecord ID.
 * Uses a single scoped query with a uniform 400 error to prevent IDOR and file ID probing.
 */
export async function assertTicketAttachmentAllowed(
  fileId: string | null | undefined,
  studentUserId: string,
) {
  if (!fileId) return;
  const file = await prisma.fileRecord.findFirst({
    where: {
      id: fileId,
      uploadedById: studentUserId,
      kind: { in: ["permission_ticket", "general"] },
    },
    select: { id: true },
  });
  if (!file) {
    throw badRequest("Ticket attachment is invalid or unavailable");
  }
}

export async function getGeofenceSettings(): Promise<GeofenceSettingsDto> {
  const row = await prisma.systemSetting.findUnique({
    where: { id: "global" },
    select: { permissionGeofence: true },
  });
  const parsed = geofenceSettingsSchema.safeParse(row?.permissionGeofence);
  return parsed.success ? parsed.data : DEFAULT_GEOFENCE;
}

export async function getPermissionSettings(): Promise<PermissionSettingsDto> {
  const row = await prisma.systemSetting.findUnique({
    where: { id: "global" },
    select: { permissionDefaultApprovalNote: true },
  });
  const note = row?.permissionDefaultApprovalNote;
  return {
    default_approval_note:
      typeof note === "string" && note.trim().length > 0 ? note : DEFAULT_APPROVAL_NOTE,
  };
}

export type PermissionWithStudent = Permission & {
  student: {
    roomNumber?: string | null;
    phone?: string | null;
    user: { name: string };
  };
};

export function toPermissionDto(p: PermissionWithStudent) {
  return {
    id: p.id,
    user_id: p.studentId,
    user_name: p.student.user.name,
    room_number: p.student.roomNumber ?? null,
    phone: p.student.phone ?? null,
    permission_type: p.permissionType,
    destination: p.destination,
    transportation_mode: p.transportationMode,
    overnight_address: p.overnightAddress,
    emergency_contact: p.emergencyContact,
    ticket_attachment_id: p.ticketAttachmentId,
    start_date: formatIsoDateOnly(p.startDate),
    end_date: formatIsoDateOnly(p.endDate),
    reason: p.reason,
    status: p.status,
    admin_note: p.adminNote,
    require_geofence: p.requireGeofence,
    created_at: p.createdAt.toISOString(),
    updated_at: p.updatedAt.toISOString(),
  };
}
