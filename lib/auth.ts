import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, username } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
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
    }),
    admin({
      ac,
      roles,
      defaultRole: "STUDENT",
      adminRoles: ["ADMIN"],
    }),
    nextCookies(),
  ],
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
