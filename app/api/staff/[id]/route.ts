import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { badRequest, forbidden, handle, notFound, readJson, requireRole } from "@/lib/server/http";
import { staffSelect, toStaffDto, updateStaffSchema } from "@/lib/server/staff";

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
 * PATCH /api/staff/{id} — ADMIN for anyone; STAFF only for their own name/password
 * (the profile page's "edit account"). Every change goes through Better Auth's API.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireRole("ADMIN", "STAFF");
  const target = await findStaff((await params).id);
  const isAdmin = session.user.role === "ADMIN";
  const isSelf = target.id === session.user.id;
  if (!isAdmin && !isSelf) throw forbidden();

  const { name, role, password } = updateStaffSchema.parse(await readJson(req));
  const h = await headers();

  if (role !== undefined && role !== target.role) {
    if (!isAdmin) throw forbidden("Only admins can change roles");
    if (isSelf) throw badRequest("You can't change your own role");
    await auth.api.setRole({ headers: h, body: { userId: target.id, role } });
  }

  if (name !== undefined && name !== target.name) {
    if (isSelf) await auth.api.updateUser({ headers: h, body: { name } });
    else await auth.api.adminUpdateUser({ headers: h, body: { userId: target.id, data: { name } } });
  }

  if (password) {
    if (isAdmin) {
      await auth.api.setUserPassword({
        headers: h,
        body: { userId: target.id, newPassword: password },
      });
    } else {
      // STAFF changing their own password: STAFF has no `set-password` permission on the admin
      // API (it would cover every user), so hash and store it with Better Auth's own context.
      const ctx = await auth.$context;
      await ctx.internalAdapter.updatePassword(target.id, await ctx.password.hash(password));
    }
  }

  return NextResponse.json(toStaffDto(await findStaff(target.id)));
});

/** DELETE /api/staff/{id} (ADMIN, not yourself) — Better Auth removes user, sessions, accounts. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireRole("ADMIN");
  const target = await findStaff((await params).id);
  if (target.id === session.user.id) throw badRequest("You can't delete your own account");
  await auth.api.removeUser({ headers: await headers(), body: { userId: target.id } });
  return NextResponse.json({ ok: true });
});
