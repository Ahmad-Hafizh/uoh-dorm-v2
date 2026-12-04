import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Roles for Better Auth's admin plugin. Keys match the Prisma `Role` enum.
 *
 * These permissions also guard the plugin's own HTTP endpoints (/api/auth/admin/*),
 * so STAFF and STUDENT receive no Better Auth admin permissions (student creation goes
 * through custom /api/students routes), preventing self-promotion or edits to admins.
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
