import { z } from "zod";
import type { User } from "@/prisma/generated/prisma/client";

/** Staff page roles are lowercase in the UI ("admin" | "staff"); the DB enum is uppercase. */
const staffRole = z
  .string()
  .transform((r) => r.toUpperCase())
  .pipe(z.enum(["ADMIN", "STAFF"]));

export const createStaffSchema = z.object({
  email: z.email(),
  password: z.string().min(8, "must be at least 8 characters"),
  name: z.string().trim().min(1),
  role: staffRole.default("STAFF"),
});

export const updateStaffSchema = z.object({
  name: z.string().trim().min(1).optional(),
  role: staffRole.optional(),
  password: z
    .string()
    .optional()
    .transform((p) => (p ? p : undefined))
    .pipe(z.string().min(8, "must be at least 8 characters").optional()),
});

export const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export function toStaffDto(u: Pick<User, "id" | "name" | "email" | "role" | "createdAt">) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role.toLowerCase(),
    created_at: u.createdAt.toISOString(),
  };
}
