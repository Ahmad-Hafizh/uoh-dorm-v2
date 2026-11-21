import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { badRequest, handle, readJson, requireSession } from "@/lib/server/http";

const bodySchema = z.object({
  currentPassword: z.string({ error: "required" }).min(1, "required"),
  newPassword: z
    .string({ error: "required" })
    .min(8, "must be at least 8 characters")
    .max(128, "must be at most 128 characters"),
});

/**
 * POST /api/account/change-password — change the signed-in user's password (any role).
 * Also the only route open to accounts that must change their initial password: on success
 * it clears mustChangePassword, signs out other sessions and refreshes the session cookie
 * cache, so proxy.ts and requireSession stop redirecting/blocking right away.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireSession({ allowPasswordChange: true });
  const { currentPassword, newPassword } = bodySchema.parse(await readJson(req));
  if (newPassword === currentPassword) {
    throw badRequest("newPassword: must differ from the current password");
  }
  const h = await headers();

  // Verifies currentPassword (400 INVALID_PASSWORD otherwise) and stores the new hash.
  await auth.api.changePassword({ headers: h, body: { currentPassword, newPassword } });
  await prisma.user.update({
    where: { id: session.user.id },
    data: { mustChangePassword: false },
  });
  await auth.api.revokeOtherSessions({ headers: h });
  // Re-read the session from the DB; this rewrites the cookie cache without the flag.
  await auth.api.getSession({ headers: h, query: { disableCookieCache: true } });

  return NextResponse.json({ ok: true });
});
