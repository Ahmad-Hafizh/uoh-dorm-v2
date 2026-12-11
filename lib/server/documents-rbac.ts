/**
 * Role-based access control helpers for Documents & Syu'un Thullab Service Requests.
 */

export function canManageDocuments(user: { role?: string | null }): boolean {
  return user.role === "ADMIN" || user.role === "STAFF";
}

export function canDeleteDocumentRequest(
  user: { id: string; role?: string | null },
  request: { studentId: string; status: string },
): boolean {
  if (user.role === "ADMIN") return true;
  return request.studentId === user.id && request.status.toUpperCase() === "PENDING";
}

export function canManageDocumentTypes(
  user: { role?: string | null },
  action: "create" | "update" | "delete",
): boolean {
  if (action === "delete") {
    return user.role === "ADMIN";
  }
  return user.role === "ADMIN" || user.role === "STAFF";
}
