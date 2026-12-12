"use client";
import { createContext, useContext, useMemo, useCallback, type ReactNode } from "react";
import { authClient, useSession, signInWithIdentifier, signOut } from "@/lib/auth-client";
import { formatUniversityId } from "@/lib/university-id";
import type { SessionUser } from "@/lib/auth-client";
import {
  type StaffPresetOrCustom,
  type StaffScope,
  STAFF_PRESETS,
  detectPresetFromScopes,
  hasAnyScope as rbacHasAnyScope,
  hasAnyStaffAccess as rbacHasAnyStaffAccess,
  hasScope as rbacHasScope,
  isHybridStaff as rbacIsHybridStaff,
  sanitizeStaffScopes,
} from "@/lib/rbac-shared";

export interface AuthUser {
  id: string;
  email: string | null;
  universityId: string | null;
  name: string;
  role: "admin" | "staff" | "student";
  staffScopes: StaffScope[];
  staffPreset: StaffPresetOrCustom | null;
  staffTitle: string | null;
  isHybridStaff: boolean;
}
type UserState = AuthUser | false | null;
interface AuthContextValue {
  user: UserState;
  setUser: (u: UserState) => void;
  login(identifier: string, password: string): Promise<{ ok: boolean; error?: string }>;
  logout(): Promise<void>;
  reload(): Promise<void>;
  staffScopes: StaffScope[];
  staffPreset: StaffPresetOrCustom | null;
  staffTitle: string | null;
  isHybridStaff: boolean;
  hasScope(scope: StaffScope): boolean;
  hasAnyScope(scopes: readonly StaffScope[]): boolean;
  hasAnyStaffAccess: boolean;
}
const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeStaffPreset(
  raw: string | null | undefined,
  scopes: StaffScope[],
): StaffPresetOrCustom | null {
  if (raw && (STAFF_PRESETS as readonly string[]).includes(raw)) {
    return raw as StaffPresetOrCustom;
  }
  if (raw === "CUSTOM") return "CUSTOM";
  if (scopes.length > 0) return detectPresetFromScopes(scopes);
  return null;
}

/**
 * AuthProvider — wraps BetterAuth's useSession() so that every screen
 * can keep calling useAuth() with the same interface as before.
 *
 * Role is lowercased (DB stores "ADMIN" → client gets "admin") so existing
 * screen components continue working, while exposing granular RBAC helpers.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();

  // Map BetterAuth session → legacy AuthUser format + RBAC metadata
  const user: UserState = useMemo(() => {
    if (isPending) return null;                // still loading
    if (!session?.user) return false;          // not authenticated
    const u = session.user as SessionUser;
    const scopes = sanitizeStaffScopes(u.staffScopes);
    const roleLower = (u.role || "STUDENT").toLowerCase() as AuthUser["role"];
    return {
      id: u.id,
      email: u.email,
      universityId: formatUniversityId(u.username),
      name: u.name,
      role: roleLower,
      staffScopes: scopes,
      staffPreset: normalizeStaffPreset(u.staffPreset, scopes),
      staffTitle: u.staffTitle?.trim() || null,
      isHybridStaff: rbacIsHybridStaff({ role: u.role, staffScopes: scopes }),
    };
  }, [session, isPending]);

  const login = useCallback(async (identifier: string, password: string) => {
    try {
      const result = await signInWithIdentifier(identifier, password);
      if (result.error) {
        return { ok: false, error: result.error.message ?? "Invalid credentials" };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Something went wrong." };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut();
  }, []);

  const reload = useCallback(async () => {
    // Ask BetterAuth client to re-fetch the session from the server.
    // useSession() is subscribed to the internal session store, so it
    // will automatically re-render with the fresh data.
    try { await authClient.getSession(); } catch { /* silent */ }
  }, []);

  // No-op: session state is managed entirely by BetterAuth.
  // Kept for interface compatibility with screens that destructure setUser.
  const setUser = useCallback(() => { }, []);

  const hasScope = useCallback(
    (scope: StaffScope) => (user ? rbacHasScope(user, scope) : false),
    [user],
  );

  const hasAnyScope = useCallback(
    (scopes: readonly StaffScope[]) => (user ? rbacHasAnyScope(user, scopes) : false),
    [user],
  );

  const staffScopes = useMemo(() => (user ? user.staffScopes : []), [user]);
  const staffPreset = user ? user.staffPreset : null;
  const staffTitle = user ? user.staffTitle : null;
  const isHybridStaff = user ? user.isHybridStaff : false;
  const hasAnyStaffAccess = user ? rbacHasAnyStaffAccess(user) : false;

  const value = useMemo(
    () => ({
      user,
      setUser,
      login,
      logout,
      reload,
      staffScopes,
      staffPreset,
      staffTitle,
      isHybridStaff,
      hasScope,
      hasAnyScope,
      hasAnyStaffAccess,
    }),
    [
      user,
      setUser,
      login,
      logout,
      reload,
      staffScopes,
      staffPreset,
      staffTitle,
      isHybridStaff,
      hasScope,
      hasAnyScope,
      hasAnyStaffAccess,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
