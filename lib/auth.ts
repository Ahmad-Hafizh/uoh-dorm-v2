import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, username } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import prisma from "@/lib/prisma";
import { ac, roles } from "@/lib/permissions";
import {
  UNIVERSITY_ID_MAX_DIGITS,
  isValidUniversityId,
  normalizeUniversityId,
} from "@/lib/university-id";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  user: {
    modelName: "user",
    additionalFields: {
      // Server-set only (input: false); returned in the session so proxy.ts and requireSession
      // can send students to /change-password until they replace their initial password.
      mustChangePassword: { type: "boolean", input: false, required: false, defaultValue: false },
    },
  },
  plugins: [
    username({
      displayUsername: false,
      schema: { user: { fields: { username: "universityId" } } },
      // University ID: "S202120", "s202120" and "202120" are the same login (stored as digits).
      usernameNormalization: normalizeUniversityId,
      usernameValidator: isValidUniversityId,
      validationOrder: { username: "post-normalization" },
      minUsernameLength: 1,
      maxUsernameLength: UNIVERSITY_ID_MAX_DIGITS,
      // The university ID is staff-managed (PATCH /api/students/{id}); users can't change it.
      immutableUsername: true,
    }),
    admin({
      ac,
      roles,
      defaultRole: "STUDENT",
      adminRoles: ["ADMIN"],
    }),
    nextCookies(),
  ],
  hooks: {
    // Better Auth's self-service /update-user would otherwise let any signed-in user change or
    // clear their own university ID (the username field). immutableUsername only covers string
    // values, so reject the key outright, including null.
    before: createAuthMiddleware(async (ctx) => {
      const body = ctx.body as Record<string, unknown> | undefined;
      if (ctx.path === "/update-user" && body && Object.hasOwn(body, "username")) {
        throw new APIError("FORBIDDEN", { message: "The university ID can only be changed by staff" });
      }
    }),
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
