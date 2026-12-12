export const STAFF_SCOPES = [
  "documents:read",
  "documents:process",
  "documents:export",
  "travel:manage",
  "students:read_basic",
  "students:read_sensitive",
  "students:manage",
  "students:export",
  "complaints:read",
  "complaints:manage",
  "permissions:read",
  "permissions:approve",
  "transport:read",
  "transport:manage",
  "forms:read",
  "forms:manage",
  "announcements:manage",
  "calendar:manage",
  "settings:dorm_manage",
] as const;

export type StaffScope = (typeof STAFF_SCOPES)[number];

export const SENSITIVE_STAFF_SCOPES: readonly StaffScope[] = [
  "documents:read",
  "documents:process",
  "documents:export",
  "students:read_sensitive",
] as const;

const SENSITIVE_SCOPE_SET = new Set<StaffScope>(SENSITIVE_STAFF_SCOPES);

export function isSensitiveScope(scope: StaffScope): boolean {
  return SENSITIVE_SCOPE_SET.has(scope);
}

export function hasSensitiveScopes(scopes: readonly StaffScope[]): boolean {
  return scopes.some((scope) => SENSITIVE_SCOPE_SET.has(scope));
}

export const STAFF_PRESETS = [
  "MUSYRIF_ASSISTANT",
  "MUSYRIF_SAKAN",
  "IDAROH_MINAH",
  "SYUUN_THULLAB",
] as const;

export type StaffPreset = (typeof STAFF_PRESETS)[number];
export type StaffPresetOrCustom = StaffPreset | "CUSTOM";

export const STAFF_PRESET_SCOPES: Record<StaffPreset, readonly StaffScope[]> = {
  MUSYRIF_ASSISTANT: [
    "travel:manage",
    "students:read_basic",
    "complaints:read",
    "complaints:manage",
    "permissions:read",
    "permissions:approve",
    "transport:read",
    "transport:manage",
    "forms:read",
    "forms:manage",
    "announcements:manage",
    "calendar:manage",
  ],
  MUSYRIF_SAKAN: [
    "travel:manage",
    "students:read_basic",
    "students:manage",
    "students:export",
    "complaints:read",
    "complaints:manage",
    "permissions:read",
    "permissions:approve",
    "transport:read",
    "transport:manage",
    "forms:read",
    "forms:manage",
    "announcements:manage",
    "calendar:manage",
    "settings:dorm_manage",
  ],
  IDAROH_MINAH: [
    "documents:read",
    "documents:process",
    "documents:export",
    "travel:manage",
    "students:read_basic",
    "students:read_sensitive",
    "students:manage",
    "students:export",
    "forms:read",
    "forms:manage",
    "announcements:manage",
  ],
  SYUUN_THULLAB: [
    "documents:read",
    "documents:process",
    "documents:export",
    "travel:manage",
    "students:read_basic",
    "students:read_sensitive",
    "students:manage",
    "students:export",
    "forms:read",
    "forms:manage",
    "announcements:manage",
    "calendar:manage",
  ],
};

export interface StaffScopeItem {
  scope: StaffScope;
  labelKey: string;
  descKey: string;
  sensitive?: boolean;
}

export interface StaffScopeGroup {
  id: string;
  labelKey: string;
  scopes: StaffScopeItem[];
}

export const STAFF_SCOPE_GROUPS: readonly StaffScopeGroup[] = [
  {
    id: "documents",
    labelKey: "scope_group_documents",
    scopes: [
      {
        scope: "documents:read",
        labelKey: "scope_documents_read",
        descKey: "scope_documents_read_desc",
        sensitive: true,
      },
      {
        scope: "documents:process",
        labelKey: "scope_documents_process",
        descKey: "scope_documents_process_desc",
        sensitive: true,
      },
      {
        scope: "documents:export",
        labelKey: "scope_documents_export",
        descKey: "scope_documents_export_desc",
        sensitive: true,
      },
    ],
  },
  {
    id: "travel",
    labelKey: "scope_group_travel",
    scopes: [
      {
        scope: "travel:manage",
        labelKey: "scope_travel_manage",
        descKey: "scope_travel_manage_desc",
      },
    ],
  },
  {
    id: "students",
    labelKey: "scope_group_students",
    scopes: [
      {
        scope: "students:read_basic",
        labelKey: "scope_students_read_basic",
        descKey: "scope_students_read_basic_desc",
      },
      {
        scope: "students:read_sensitive",
        labelKey: "scope_students_read_sensitive",
        descKey: "scope_students_read_sensitive_desc",
        sensitive: true,
      },
      {
        scope: "students:manage",
        labelKey: "scope_students_manage",
        descKey: "scope_students_manage_desc",
      },
      {
        scope: "students:export",
        labelKey: "scope_students_export",
        descKey: "scope_students_export_desc",
      },
    ],
  },
  {
    id: "complaints",
    labelKey: "scope_group_complaints",
    scopes: [
      {
        scope: "complaints:read",
        labelKey: "scope_complaints_read",
        descKey: "scope_complaints_read_desc",
      },
      {
        scope: "complaints:manage",
        labelKey: "scope_complaints_manage",
        descKey: "scope_complaints_manage_desc",
      },
    ],
  },
  {
    id: "permissions",
    labelKey: "scope_group_permissions",
    scopes: [
      {
        scope: "permissions:read",
        labelKey: "scope_permissions_read",
        descKey: "scope_permissions_read_desc",
      },
      {
        scope: "permissions:approve",
        labelKey: "scope_permissions_approve",
        descKey: "scope_permissions_approve_desc",
      },
    ],
  },
  {
    id: "transport",
    labelKey: "scope_group_transport",
    scopes: [
      {
        scope: "transport:read",
        labelKey: "scope_transport_read",
        descKey: "scope_transport_read_desc",
      },
      {
        scope: "transport:manage",
        labelKey: "scope_transport_manage",
        descKey: "scope_transport_manage_desc",
      },
    ],
  },
  {
    id: "forms",
    labelKey: "scope_group_forms",
    scopes: [
      {
        scope: "forms:read",
        labelKey: "scope_forms_read",
        descKey: "scope_forms_read_desc",
      },
      {
        scope: "forms:manage",
        labelKey: "scope_forms_manage",
        descKey: "scope_forms_manage_desc",
      },
    ],
  },
  {
    id: "announcements_calendar",
    labelKey: "scope_group_comms",
    scopes: [
      {
        scope: "announcements:manage",
        labelKey: "scope_announcements_manage",
        descKey: "scope_announcements_manage_desc",
      },
      {
        scope: "calendar:manage",
        labelKey: "scope_calendar_manage",
        descKey: "scope_calendar_manage_desc",
      },
    ],
  },
  {
    id: "settings",
    labelKey: "scope_group_settings",
    scopes: [
      {
        scope: "settings:dorm_manage",
        labelKey: "scope_settings_dorm_manage",
        descKey: "scope_settings_dorm_manage_desc",
      },
    ],
  },
];

const VALID_SCOPE_SET = new Set<string>(STAFF_SCOPES);

export type RbacSubject =
  | {
      role?: string | null;
      staffScopes?: readonly string[] | null;
    }
  | null
  | undefined;

export function sanitizeStaffScopes(input: unknown): StaffScope[] {
  if (!Array.isArray(input)) return [];
  const selected = new Set<string>();
  for (const item of input) {
    if (typeof item === "string" && VALID_SCOPE_SET.has(item)) {
      selected.add(item);
    }
  }
  // Preserve canonical order
  return STAFF_SCOPES.filter((scope) => selected.has(scope));
}

export function detectPresetFromScopes(scopes: readonly string[]): StaffPresetOrCustom {
  const normalized = sanitizeStaffScopes(scopes);
  for (const preset of STAFF_PRESETS) {
    const presetScopes = sanitizeStaffScopes(STAFF_PRESET_SCOPES[preset]);
    if (
      presetScopes.length === normalized.length &&
      presetScopes.every((scope, idx) => scope === normalized[idx])
    ) {
      return preset;
    }
  }
  return "CUSTOM";
}

export function isAdminRole(user: RbacSubject): boolean {
  return String(user?.role ?? "").toUpperCase() === "ADMIN";
}

export function hasScope(user: RbacSubject, scope: StaffScope): boolean {
  if (!user) return false;
  if (isAdminRole(user)) return true;
  return sanitizeStaffScopes(user.staffScopes).includes(scope);
}

export function hasAnyScope(user: RbacSubject, scopes: readonly StaffScope[]): boolean {
  if (!user) return false;
  if (isAdminRole(user)) return true;
  const userScopes = sanitizeStaffScopes(user.staffScopes);
  return scopes.some((scope) => userScopes.includes(scope));
}

export function hasAllScopes(user: RbacSubject, scopes: readonly StaffScope[]): boolean {
  if (!user) return false;
  if (isAdminRole(user)) return true;
  const userScopes = sanitizeStaffScopes(user.staffScopes);
  return scopes.every((scope) => userScopes.includes(scope));
}

export function hasAnyStaffAccess(user: RbacSubject): boolean {
  if (!user) return false;
  if (isAdminRole(user)) return true;
  return sanitizeStaffScopes(user.staffScopes).length > 0;
}

export function isHybridStaff(user: RbacSubject): boolean {
  if (!user) return false;
  return (
    String(user.role ?? "").toUpperCase() === "STUDENT" &&
    sanitizeStaffScopes(user.staffScopes).length > 0
  );
}

function matchesPrefix(pathname: string, route: string): boolean {
  if (route.endsWith("/")) {
    return pathname.startsWith(route) && pathname.length > route.length;
  }
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function canAccessStaffRoute(user: RbacSubject, pathname: string): boolean {
  if (!user) return false;
  if (matchesPrefix(pathname, "/staff")) {
    return isAdminRole(user);
  }
  if (matchesPrefix(pathname, "/students")) {
    return hasScope(user, "students:read_basic");
  }
  if (matchesPrefix(pathname, "/transport")) {
    return hasAnyScope(user, ["transport:read", "transport:manage"]);
  }
  if (matchesPrefix(pathname, "/forms/")) {
    return hasAnyScope(user, ["forms:read", "forms:manage"]);
  }
  return true;
}
