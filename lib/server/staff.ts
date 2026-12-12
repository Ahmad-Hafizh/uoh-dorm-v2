import { z } from "zod";
import type { Prisma } from "@/prisma/generated/prisma/client";
import {
  STAFF_PRESETS,
  STAFF_SCOPES,
  detectPresetFromScopes,
  sanitizeStaffScopes,
  type StaffScope,
} from "@/lib/rbac-shared";

/** Staff page roles are lowercase in the UI ("admin" | "staff"); the DB enum is uppercase. */
const staffRole = z
  .string()
  .transform((r) => r.toUpperCase())
  .pipe(z.enum(["ADMIN", "STAFF"]));

const staffScopeEnum = z.enum(STAFF_SCOPES);
const staffPresetEnum = z.enum([...STAFF_PRESETS, "CUSTOM"]);

const optionalTitle = z
  .string()
  .trim()
  .max(80)
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null));

export const createStaffSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(8, "must be at least 8 characters")
    .max(128, "must be at most 128 characters"),
  name: z.string().trim().min(1).max(120),
  role: staffRole.default("STAFF"),
  staffScopes: z.array(staffScopeEnum).optional(),
  staffPreset: staffPresetEnum.nullable().optional(),
  staffTitle: optionalTitle,
});

export const updateStaffSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: staffRole.optional(),
  staffScopes: z.array(staffScopeEnum).optional(),
  staffPreset: staffPresetEnum.nullable().optional(),
  staffTitle: optionalTitle,
  banned: z.boolean().optional(),
  currentPassword: z
    .string()
    .optional()
    .transform((p) => (p ? p : undefined))
    .pipe(z.string().min(1).max(128).optional()),
  password: z
    .string()
    .optional()
    .transform((p) => (p ? p : undefined))
    .pipe(
      z
        .string()
        .min(8, "must be at least 8 characters")
        .max(128, "must be at most 128 characters")
        .optional(),
    ),
});

export const createDelegationSchema = z.object({
  userId: z.string().trim().min(1),
  staffScopes: z.array(staffScopeEnum).min(1, "At least one scope must be selected"),
  staffPreset: staffPresetEnum.nullable().optional(),
  staffTitle: optionalTitle,
});

export const updateDelegationSchema = z.object({
  staffScopes: z.array(staffScopeEnum).min(1, "At least one scope must be selected").optional(),
  staffPreset: staffPresetEnum.nullable().optional(),
  staffTitle: optionalTitle,
});

export const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  staffScopes: true,
  staffPreset: true,
  staffTitle: true,
  banned: true,
  universityId: true,
  createdAt: true,
  student: {
    select: {
      roomNumber: true,
      arabicName: true,
      residenceStatus: true,
    },
  },
} as const;

export type StaffSelectRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

export function resolveStaffScopeWrite(
  role: string,
  scopesInput: readonly string[] | undefined,
): { staffScopes: StaffScope[]; staffPreset: string | null } {
  if (role.toUpperCase() === "ADMIN") {
    return { staffScopes: [], staffPreset: null };
  }
  const normalized = sanitizeStaffScopes(scopesInput);
  return {
    staffScopes: normalized,
    staffPreset: normalized.length > 0 ? detectPresetFromScopes(normalized) : null,
  };
}

export function toStaffDto(u: StaffSelectRow) {
  const isAdmin = u.role === "ADMIN";
  const normalizedScopes = isAdmin ? [] : sanitizeStaffScopes(u.staffScopes);
  const resolvedPreset = isAdmin
    ? null
    : normalizedScopes.length > 0
      ? (u.staffPreset ?? detectPresetFromScopes(normalizedScopes))
      : null;

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role.toLowerCase(),
    staff_scopes: normalizedScopes,
    staff_preset: resolvedPreset,
    staff_title: u.staffTitle ?? null,
    banned: Boolean(u.banned),
    university_id: u.universityId ?? null,
    room_number: u.student?.roomNumber ?? null,
    arabic_name: u.student?.arabicName ?? null,
    residence_status: u.student?.residenceStatus ?? null,
    created_at: u.createdAt.toISOString(),
  };
}
