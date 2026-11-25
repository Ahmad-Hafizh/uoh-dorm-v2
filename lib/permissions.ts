import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Roles for Better Auth's admin plugin. Keys match the Prisma `Role` enum.
 *
 * These permissions also guard the plugin's own HTTP endpoints (/api/auth/admin/*),
 * so STAFF only gets `user:create`: no set-role, update or delete, which would let a
 * staff member promote themselves or edit admins by calling those endpoints directly.
 */
export const ac = createAccessControl(defaultStatements);

export const roles = {
  ADMIN: ac.newRole(adminAc.statements),
  // Student creation goes through custom /api/students routes via Prisma; STAFF needs no Better Auth admin permissions.
  STAFF: ac.newRole({ user: [], session: [] }),
  STUDENT: ac.newRole({ user: [], session: [] }),
};

export type AppRole = keyof typeof roles;
export const APP_ROLES = Object.keys(roles) as AppRole[];
