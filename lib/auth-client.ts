import { createAuthClient } from "better-auth/react";
import { adminClient, usernameClient } from "better-auth/client/plugins";
import { ac, roles } from "@/lib/permissions";

export const authClient = createAuthClient({
  plugins: [usernameClient(), adminClient({ ac, roles })],
});

export const { signIn, signOut, useSession } = authClient;

/**
 * Sign in with an email (staff) or a university ID (students). Better Auth's endpoint calls it
 * `username`; it is stored in user.universityId.
 * Anything containing "@" is treated as an email.
 */
export function signInWithIdentifier(identifier: string, password: string) {
  const id = identifier.trim();
  return id.includes("@")
    ? signIn.email({ email: id, password })
    : signIn.username({ username: id, password });
}

// Session user with the app's `role` field (ADMIN | STAFF | STUDENT).
export type SessionUser = {
  id: string;
  name: string;
  email: string | null;
  /** University ID (Better Auth names it `username` in session data). */
  username?: string | null;
  emailVerified: boolean;
  image?: string | null;
  createdAt: Date;
  updatedAt: Date;
  role: "ADMIN" | "STAFF" | "STUDENT";
  staffScopes?: string[] | null;
  staffPreset?: string | null;
  staffTitle?: string | null;
};
