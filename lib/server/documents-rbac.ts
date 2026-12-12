import { hasAnyScope, hasScope, isAdminRole, type RbacSubject } from "@/lib/rbac-shared";

/**
 * Role-based & scope-based access control helpers for Documents & Syu'un Thullab Service Requests
 * and Seasonal Travel Census campaigns.
 */

export function canReadDocuments(user: RbacSubject): boolean {
  return hasAnyScope(user, ["documents:read", "documents:process", "documents:export"]);
}

export function canManageDocuments(user: RbacSubject): boolean {
  return hasScope(user, "documents:process");
}

export function canExportDocuments(user: RbacSubject): boolean {
  return hasScope(user, "documents:export");
}

export function canManageTravelCampaigns(user: RbacSubject): boolean {
  return hasScope(user, "travel:manage");
}

export function canDeleteDocumentRequest(
  user: { id: string; role?: string | null },
  request: { studentId: string; status: string },
): boolean {
  if (isAdminRole(user)) return true;
  return request.studentId === user.id && request.status.toUpperCase() === "PENDING";
}

export function canManageDocumentTypes(
  user: RbacSubject,
  action: "create" | "update" | "delete",
): boolean {
  if (action === "delete") {
    return isAdminRole(user);
  }
  return hasScope(user, "documents:process");
}
