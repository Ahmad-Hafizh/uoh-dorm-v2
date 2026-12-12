import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, username } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import prisma from "@/lib/prisma";
import { ac, roles } from "@/lib/permissions";
import { getProfileEditPolicy } from "@/lib/server/profile-edit-policy";
import {
  UNIVERSITY_ID_MAX_DIGITS,
  isValidUniversityId,
  normalizeUniversityId,
} from "@/lib/university-id";

const trustedProxies = (process.env.TRUSTED_PROXIES ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const trustedOrigins = Array.from(
  new Set(
    [
      process.env.BETTER_AUTH_URL,
      process.env.URL,
      process.env.DEPLOY_PRIME_URL,
    ]
      .map((u) => u?.trim().replace(/\/+$/, ""))
      .filter((u): u is string => Boolean(u)),
  ),
);

const MUST_CHANGE_ALLOWED_AUTH_PATHS = new Set([
  "/get-session",
  "/sign-out",
  "/sign-in/email",
  "/sign-in/username",
  "/change-password",
  "/revoke-other-sessions",
]);

export const auth = betterAuth({
  baseURL: (process.env.BETTER_AUTH_URL || process.env.URL)?.trim().replace(/\/+$/, ""),
  trustedOrigins,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  disabledPaths: ["/is-username-available"],
  user: {
    modelName: "user",
    additionalFields: {
      // Server-set only (input: false); returned in the session so proxy.ts and requireSession
      // can send students to /change-password until they replace their initial password.
      mustChangePassword: { type: "boolean", input: false, required: false, defaultValue: false },
      staffScopes: { type: "string[]", input: false, required: false, defaultValue: [] },
      staffPreset: { type: "string", input: false, required: false },
      staffTitle: { type: "string", input: false, required: false },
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
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/is-username-available") {
        throw new APIError("NOT_FOUND", { message: "Not found" });
      }

      const body = ctx.body as Record<string, unknown> | undefined;
      if (ctx.path === "/update-user" && body && Object.hasOwn(body, "username")) {
        throw new APIError("FORBIDDEN", { message: "The university ID can only be changed by staff" });
      }

      // Enforce mustChangePassword quarantine and profile-edit policy on Better Auth routes too.
      if (!MUST_CHANGE_ALLOWED_AUTH_PATHS.has(ctx.path)) {
        const session = await getSessionFromCtx(ctx);
        const user = session?.user as
          | { role?: string | null; mustChangePassword?: boolean | null }
          | undefined;
        if (user?.mustChangePassword) {
          throw new APIError("FORBIDDEN", { message: "Password change required" });
        }
        if (ctx.path === "/update-user" && body) {
          if (
            Object.hasOwn(body, "staffScopes") ||
            Object.hasOwn(body, "staffPreset") ||
            Object.hasOwn(body, "staffTitle")
          ) {
            throw new APIError("FORBIDDEN", {
              message: "Staff RBAC fields can only be modified by an administrator",
            });
          }
          if (Object.hasOwn(body, "image")) {
            throw new APIError("FORBIDDEN", {
              message: "Profile image cannot be modified",
            });
          }
          if (Object.hasOwn(body, "name")) {
            if (
              user?.role === "STUDENT" &&
              !(await getProfileEditPolicy()).allowEnglishName
            ) {
              throw new APIError("FORBIDDEN", {
                message: "Profile name can only be changed by staff",
              });
            }
            const rawName = body.name;
            if (
              typeof rawName !== "string" ||
              rawName.trim().length < 1 ||
              rawName.trim().length > 120
            ) {
              throw new APIError("BAD_REQUEST", {
                message: "Name must be between 1 and 120 characters",
              });
            }
            body.name = rawName.trim();
          }
        }
      }
    }),
  },
  session: {
    // Disabled so revocations, bans, role changes, and password changes take effect immediately
    // across both custom routes and Better Auth's own /update-user and /list-sessions endpoints.
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: [
        "x-nf-client-connection-ip",
        "x-vercel-forwarded-for",
        "cf-connecting-ip",
        "x-real-ip",
        "x-forwarded-for",
      ],
      ...(trustedProxies.length ? { trustedProxies } : {}),
    },
    useSecureCookies:
      process.env.NODE_ENV === "production" &&
      !(process.env.BETTER_AUTH_URL ?? "").startsWith("http://"),
  },
});

export type Session = typeof auth.$Infer.Session;
