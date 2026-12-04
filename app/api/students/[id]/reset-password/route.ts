import { headers } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { badRequest, forbidden, handle, notFound, requireRole } from "@/lib/server/http";
import { isValidUniversityId, normalizeUniversityId } from "@/lib/university-id";

type Ctx = { params: Promise<{ id: string }> };

// Better Auth default credential password bounds (used by auth.api.setUserPassword).
const BETTER_AUTH_MIN_PASSWORD_LEN = 8;
const BETTER_AUTH_MAX_PASSWORD_LEN = 128;

/**
 * POST /api/students/[id]/reset-password (ADMIN only)
 *
 * Resets a STUDENT account's password back to their canonical digits-only `universityId`
 * (matching initial onboarding in `lib/server/create-students.ts`), forces a password change
 * on next login (`mustChangePassword: true`), and revokes all active sessions immediately.
 */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  await requireRole("ADMIN");
  const { id } = await params;

  const student = await prisma.student.findUnique({
    where: { userId: id },
    include: {
      user: {
        select: {
          id: true,
          role: true,
          name: true,
          universityId: true,
        },
      },
    },
  });

  if (!student) {
    // Reject attempts targeting an existing STAFF/ADMIN account with 403 rather than leaking/allowing reset.
    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (existingUser && existingUser.role !== "STUDENT") {
      throw forbidden("Only student accounts can be reset through this endpoint");
    }
    throw notFound("Student not found");
  }

  if (student.user.role !== "STUDENT") {
    throw forbidden("Only student accounts can be reset through this endpoint");
  }

  const rawUid = (student.user.universityId ?? "").trim();
  const universityId = normalizeUniversityId(rawUid);
  if (!universityId || !isValidUniversityId(universityId)) {
    throw badRequest("Student does not have a valid University ID to use as the reset password");
  }
  if (universityId.length > BETTER_AUTH_MAX_PASSWORD_LEN) {
    throw badRequest("Student University ID exceeds maximum password length");
  }

  let sessionsRevoked = 0;

  if (universityId.length >= BETTER_AUTH_MIN_PASSWORD_LEN) {
    // Standard path: use Better Auth's official admin setUserPassword API.
    const h = await headers();
    await auth.api.setUserPassword({
      headers: h,
      body: { userId: student.userId, newPassword: universityId },
    });

    // Atomically enforce first-login password change and revoke all active sessions.
    const [, deletedSessions] = await prisma.$transaction([
      prisma.user.update({
        where: { id: student.userId },
        data: { mustChangePassword: true },
      }),
      prisma.session.deleteMany({
        where: { userId: student.userId },
      }),
    ]);
    sessionsRevoked = deletedSessions.count;
  } else {
    // Legacy short University IDs (< 8 digits, e.g. 202120) are permitted during student creation
    // in `lib/server/create-students.ts` via Better Auth's own password hasher. Mirror that exact
    // credential update atomically so reset never fails with PASSWORD_TOO_SHORT (400) or 500.
    const ctx = await auth.$context;
    const hashedPassword = await ctx.password.hash(universityId);
    const credentialAccount = await prisma.account.findFirst({
      where: { userId: student.userId, providerId: "credential" },
      select: { id: true },
    });

    const deletedSessions = await prisma.$transaction(async (tx) => {
      if (credentialAccount) {
        await tx.account.update({
          where: { id: credentialAccount.id },
          data: { password: hashedPassword },
        });
      } else {
        await tx.account.create({
          data: {
            id: ctx.generateId({ model: "account" }) || crypto.randomUUID(),
            accountId: student.userId,
            providerId: "credential",
            userId: student.userId,
            password: hashedPassword,
          },
        });
      }
      await tx.user.update({
        where: { id: student.userId },
        data: { mustChangePassword: true },
      });
      return tx.session.deleteMany({
        where: { userId: student.userId },
      });
    });
    sessionsRevoked = deletedSessions.count;
  }

  return NextResponse.json({
    ok: true,
    studentId: student.userId,
    universityId,
    sessionsRevoked,
  });
});
