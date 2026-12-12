import { NextResponse } from "next/server";
import type { Session } from "@/lib/auth";
import { forbidden, requireSession } from "@/lib/server/http";
import {
  type StaffScope,
  hasAnyScope,
  hasAnyStaffAccess,
  hasScope,
  isAdminRole,
} from "@/lib/rbac-shared";

export async function requireScope(scope: StaffScope): Promise<Session> {
  const session = await requireSession();
  if (!hasScope(session.user, scope)) {
    throw forbidden("Insufficient permissions");
  }
  return session;
}

export async function requireAnyScope(...scopes: StaffScope[]): Promise<Session> {
  const session = await requireSession();
  if (!hasAnyScope(session.user, scopes)) {
    throw forbidden("Insufficient permissions");
  }
  return session;
}

export async function requireStaffDeskAccess(): Promise<Session> {
  const session = await requireSession();
  if (!hasAnyStaffAccess(session.user)) {
    throw forbidden("Staff desk access required");
  }
  return session;
}

/**
 * Prevents non-ADMIN actors (including Hybrid Students and regular Staff) from approving,
 * processing, or modifying records belonging to themselves.
 */
export function assertNotSelfAction(
  actor: { id: string; role?: string | null },
  targetStudentUserId: string | null | undefined,
): NextResponse | null {
  if (
    !isAdminRole(actor) &&
    typeof targetStudentUserId === "string" &&
    targetStudentUserId.length > 0 &&
    actor.id === targetStudentUserId
  ) {
    return NextResponse.json(
      {
        error: "Self-approval or self-modification is forbidden",
        detail: "Self-approval or self-modification is forbidden",
        code: "SELF_ACTION_FORBIDDEN",
      },
      { status: 403 },
    );
  }
  return null;
}

/**
 * Dual-mode view resolver for routes shared by students and staff (e.g., /documents, /complaints, /permissions, /forms, /travel-campaigns).
 * - ADMIN: always staff view.
 * - STAFF: must hold at least one of `requiredScopes` (else 403).
 * - STUDENT: staff view ONLY when `?view=staff` (or `?scope=staff`) is explicitly passed AND the user holds at least one of `requiredScopes` (403 if `?view=staff` without scope); otherwise returns `false` (personal student mode).
 */
export function isStaffViewRequested(
  request: Request,
  user: { role?: string | null; staffScopes?: readonly string[] | null },
  requiredScopes: readonly StaffScope[],
): boolean {
  const role = String(user.role ?? "").toUpperCase();
  if (role === "ADMIN") return true;

  if (role === "STAFF") {
    if (!hasAnyScope(user, requiredScopes)) {
      throw forbidden("Insufficient permissions");
    }
    return true;
  }

  const url = new URL(request.url);
  const viewParam = (url.searchParams.get("view") ?? url.searchParams.get("scope") ?? "").toLowerCase();
  if (viewParam === "staff") {
    if (!hasAnyScope(user, requiredScopes)) {
      throw forbidden("Insufficient permissions");
    }
    return true;
  }

  return false;
}
