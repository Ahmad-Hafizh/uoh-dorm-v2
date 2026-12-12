import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { badRequest, forbidden, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import {
  assertPasswordChangeAllowed,
  clearPasswordChangeFailures,
  recordPasswordChangeFailure,
} from "@/lib/server/password-rate-limit";
import {
  resolveStaffScopeWrite,
  staffSelect,
  toStaffDto,
  updateStaffSchema,
} from "@/lib/server/staff";

type Ctx = { params: Promise<{ id: string }> };

async function findStaff(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: staffSelect });
  if (!user || user.role === "STUDENT") throw notFound("Staff member not found");
  return user;
}

/** GET /api/staff/{id} (ADMIN). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  return NextResponse.json(toStaffDto(await findStaff((await params).id)));
});

/**
 * PATCH /api/staff/{id} — ADMIN for anyone (role, scopes, title, ban/unban, password);
 * STAFF only for their own name/password ("edit account").
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireRole("ADMIN", "STAFF");
  const { id } = await params;
  const isAdmin = session.user.role === "ADMIN";
  const isSelf = id === session.user.id;
  // Enforce self-only access for STAFF before touching the database to prevent ID/role probing.
  if (!isAdmin && !isSelf) throw forbidden();

  const target = await findStaff(id);
  const {
    name,
    role,
    staffScopes,
    staffPreset,
    staffTitle,
    banned,
    currentPassword,
    password,
  } = updateStaffSchema.parse(await readJson(req));

  const touchesPrivilegedFields =
    role !== undefined ||
    staffScopes !== undefined ||
    staffPreset !== undefined ||
    staffTitle !== undefined ||
    banned !== undefined;

  if (!isAdmin && touchesPrivilegedFields) {
    throw forbidden("Only admins can modify staff roles, scopes, or account status");
  }

  // Validate all guards upfront before executing any mutation so a failed request leaves no partial writes.
  const roleChanged = role !== undefined && role !== target.role;
  if (roleChanged && isSelf) {
    throw badRequest("You can't change your own role");
  }
  if (banned === true && isSelf) {
    throw badRequest("You can't suspend your own account");
  }
  if (password && isSelf) {
    if (!currentPassword) {
      throw badRequest("Current password is required to change your password");
    }
    assertPasswordChangeAllowed(session.user.id);
  }

  const h = await headers();

  // For self password changes, verify currentPassword before mutating name so an invalid password never partially writes.
  if (password && isSelf) {
    try {
      await auth.api.changePassword({
        headers: h,
        body: { currentPassword: currentPassword!, newPassword: password, revokeOtherSessions: true },
      });
      clearPasswordChangeFailures(session.user.id);
    } catch (err) {
      recordPasswordChangeFailure(session.user.id);
      throw err;
    }
  }

  if (roleChanged) {
    await auth.api.setRole({ headers: h, body: { userId: target.id, role: role! } });
  }

  if (name !== undefined && name !== target.name) {
    if (isSelf) await auth.api.updateUser({ headers: h, body: { name } });
    else await auth.api.adminUpdateUser({ headers: h, body: { userId: target.id, data: { name } } });
  }

  if (isAdmin) {
    const effectiveRole = role ?? target.role;
    const rbacUpdateData: {
      staffScopes?: string[];
      staffPreset?: string | null;
      staffTitle?: string | null;
    } = {};

    if (effectiveRole === "ADMIN") {
      if (roleChanged || target.staffScopes.length > 0 || target.staffPreset !== null) {
        rbacUpdateData.staffScopes = [];
        rbacUpdateData.staffPreset = null;
      }
    } else if (staffScopes !== undefined || roleChanged) {
      const resolved = resolveStaffScopeWrite(
        effectiveRole,
        staffScopes ?? target.staffScopes,
      );
      rbacUpdateData.staffScopes = resolved.staffScopes;
      rbacUpdateData.staffPreset = resolved.staffPreset;
    }

    if (staffTitle !== undefined && staffTitle !== target.staffTitle) {
      rbacUpdateData.staffTitle = staffTitle;
    }

    if (Object.keys(rbacUpdateData).length > 0) {
      await prisma.user.update({
        where: { id: target.id },
        data: rbacUpdateData,
      });
    }

    if (banned !== undefined && banned !== Boolean(target.banned)) {
      if (banned) {
        await auth.api.banUser({ headers: h, body: { userId: target.id } });
        await prisma.session.deleteMany({ where: { userId: target.id } });
      } else {
        await auth.api.unbanUser({ headers: h, body: { userId: target.id } });
      }
    }
  }

  if (password && !isSelf) {
    // Admin resetting another staff/admin password forces rotation on next sign-in and atomically revokes all sessions.
    await auth.api.setUserPassword({
      headers: h,
      body: { userId: target.id, newPassword: password },
    });
    await prisma.$transaction([
      prisma.user.update({
        where: { id: target.id },
        data: { mustChangePassword: true },
      }),
      prisma.session.deleteMany({
        where: { userId: target.id },
      }),
    ]);
  }

  return NextResponse.json(toStaffDto(await findStaff(target.id)));
});

/**
 * DELETE /api/staff/{id} (ADMIN, not yourself) — Better Auth removes user, sessions, accounts.
 * Operational records authored/handled by staff (files, announcements, complaint replies,
 * document requests, permissions) are preserved and detached via SetNull foreign keys.
 */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireRole("ADMIN");
  const target = await findStaff((await params).id);
  if (target.id === session.user.id) throw badRequest("You can't delete your own account");
  await auth.api.removeUser({ headers: await headers(), body: { userId: target.id } });
  return NextResponse.json({ ok: true });
});
