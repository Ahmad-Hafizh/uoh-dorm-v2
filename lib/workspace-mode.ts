export const WORKSPACE_MODE_COOKIE = "uoh_workspace_mode";
export const WORKSPACE_MODE_COOKIE_MAX_AGE = 2_592_000; // 30 days

export type WorkspaceMode = "student" | "staff";

export const STAFF_ONLY_PREFIXES = ["/transport", "/students", "/staff"] as const;
export const STUDENT_ONLY_PREFIXES = ["/schedule"] as const;

export function isStaffOnlyRoute(pathname: string): boolean {
  if (STAFF_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  return pathname.startsWith("/forms/") && pathname.length > "/forms/".length;
}

export function isStudentOnlyRoute(pathname: string): boolean {
  return STUDENT_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function readWorkspaceModeCookie(): WorkspaceMode | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${WORKSPACE_MODE_COOKIE}=`));
  if (!match) return null;
  const val = decodeURIComponent(match.slice(WORKSPACE_MODE_COOKIE.length + 1)).toLowerCase();
  if (val === "staff" || val === "student") return val;
  return null;
}

export function writeWorkspaceModeCookie(mode: WorkspaceMode): void {
  if (typeof document === "undefined") return;
  document.cookie = `${WORKSPACE_MODE_COOKIE}=${mode}; path=/; max-age=${WORKSPACE_MODE_COOKIE_MAX_AGE}; SameSite=Lax`;
}
