import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import {
  STAFF_PRESET_SCOPES,
  sanitizeStaffScopes,
  type StaffScope,
} from "@/lib/rbac-shared";
import {
  StaffAccountRole,
  StaffFormValues,
  StaffMember,
  StaffRole,
  StaffRoleFilter,
  StaffTab,
} from "./types";
import { EMPTY_STAFF_FORM, STAFF_PASSWORD_MIN_LENGTH } from "./constants";

function normalizeAccountRole(role: string | undefined): StaffAccountRole {
  const upper = role?.toUpperCase();
  if (upper === "ADMIN") return "admin";
  if (upper === "STUDENT") return "student";
  return "staff";
}

function normalizeStaffItem(item: StaffMember): StaffMember {
  return {
    ...item,
    role: normalizeAccountRole(item.role),
    staff_scopes: sanitizeStaffScopes(item.staff_scopes),
    banned: Boolean(item.banned),
  };
}

export function useStaffPage() {
  const { t, lang, dir } = useI18n();
  const { user: me, reload: reloadAuth } = useAuth();

  const [activeTab, setActiveTab] = useState<StaffTab>("staff");
  const [rows, setRows] = useState<StaffMember[]>([]);
  const [delegations, setDelegations] = useState<StaffMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const hasLoadedDataRef = useRef(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<StaffRoleFilter>("all");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState<StaffFormValues>(EMPTY_STAFF_FORM);
  const [saving, setSaving] = useState(false);

  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [editingDelegation, setEditingDelegation] = useState<StaffMember | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<StaffMember | null>(null);
  const [revoking, setRevoking] = useState(false);

  const [togglingBanId, setTogglingBanId] = useState<string | null>(null);

  const currentUserId = me ? me.id : null;

  const fetchStaff = useCallback(async () => {
    const res = await api.get("/staff");
    const data = res.data;
    if (Array.isArray(data)) {
      return {
        staff: data.map(normalizeStaffItem),
        delegations: [] as StaffMember[],
      };
    }
    const rawStaff = Array.isArray(data?.staff) ? data.staff : [];
    const rawDelegations = Array.isArray(data?.delegations) ? data.delegations : [];
    return {
      staff: rawStaff.map(normalizeStaffItem),
      delegations: rawDelegations.map(normalizeStaffItem),
    };
  }, []);

  const load = useCallback(
    async (isRetry = false) => {
      try {
        const result = await fetchStaff();
        setRows(result.staff);
        setDelegations(result.delegations);
        setLoadError(null);
        hasLoadedDataRef.current = true;
      } catch (e) {
        const detail = axios.isAxiosError(e) ? e.response?.data?.detail : undefined;
        const message = detail ? formatApiError(detail) : t("staff_load_error");
        if (hasLoadedDataRef.current && !isRetry) {
          toast.error(message);
        } else {
          setLoadError(message);
        }
      } finally {
        setLoaded(true);
        setRetrying(false);
      }
    },
    [fetchStaff, t],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await fetchStaff();
        if (!active) return;
        setRows(result.staff);
        setDelegations(result.delegations);
        setLoadError(null);
        hasLoadedDataRef.current = true;
      } catch (e) {
        if (!active) return;
        const detail = axios.isAxiosError(e) ? e.response?.data?.detail : undefined;
        const message = detail ? formatApiError(detail) : t("staff_load_error");
        if (hasLoadedDataRef.current) {
          toast.error(message);
        } else {
          setLoadError(message);
        }
      } finally {
        if (active) {
          setLoaded(true);
          setRetrying(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchStaff, t]);

  const retryLoad = useCallback(() => {
    setRetrying(true);
    void load(true);
  }, [load]);

  const adminCount = useMemo(
    () => rows.filter((r) => r.role === "admin").length,
    [rows],
  );
  const staffCount = useMemo(
    () => rows.filter((r) => r.role === "staff").length,
    [rows],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (roleFilter !== "all" && r.role !== roleFilter) return false;
      if (!query) return true;
      return (
        r.name.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query) ||
        (r.staff_title ?? "").toLowerCase().includes(query)
      );
    });
  }, [rows, roleFilter, search]);

  const filteredDelegations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return delegations;
    return delegations.filter(
      (r) =>
        r.name.toLowerCase().includes(query) ||
        (r.arabic_name ?? "").toLowerCase().includes(query) ||
        (r.university_id ?? "").toLowerCase().includes(query) ||
        (r.room_number ?? "").toLowerCase().includes(query) ||
        (r.staff_title ?? "").toLowerCase().includes(query),
    );
  }, [delegations, search]);

  const activeFilterCount = activeTab === "staff" && roleFilter !== "all" ? 1 : 0;
  const hasAnyFilter = search.trim().length > 0 || activeFilterCount > 0;

  const clearAllFilters = useCallback(() => {
    setSearch("");
    setRoleFilter("all");
  }, []);

  const openNew = useCallback(() => {
    setEditing(null);
    setForm(EMPTY_STAFF_FORM);
    setOpen(true);
  }, []);

  const openEdit = useCallback((r: StaffMember) => {
    const normalizedRole: StaffRole = r.role === "admin" ? "admin" : "staff";
    setEditing(r);
    setForm({
      email: r.email,
      name: r.name,
      role: normalizedRole,
      staffScopes:
        normalizedRole === "staff"
          ? r.staff_scopes.length > 0
            ? sanitizeStaffScopes(r.staff_scopes)
            : sanitizeStaffScopes(STAFF_PRESET_SCOPES.MUSYRIF_SAKAN)
          : [],
      staffTitle: r.staff_title ?? "",
      currentPassword: "",
      password: "",
    });
    setOpen(true);
  }, []);

  const openAssignStudent = useCallback(() => {
    setEditingDelegation(null);
    setAssignDialogOpen(true);
  }, []);

  const openEditDelegation = useCallback((member: StaffMember) => {
    setEditingDelegation(member);
    setAssignDialogOpen(true);
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const isSelfEditing = Boolean(editing && currentUserId && editing.id === currentUserId);

    if (!editing && form.password.length < STAFF_PASSWORD_MIN_LENGTH) {
      toast.error(t("staff_password_min_length"));
      return;
    }

    if (editing && form.password.length > 0) {
      if (form.password.length < STAFF_PASSWORD_MIN_LENGTH) {
        toast.error(t("staff_password_min_length"));
        return;
      }
      if (isSelfEditing && !form.currentPassword) {
        toast.error(t("staff_current_password_required"));
        return;
      }
    }

    setSaving(true);
    try {
      if (editing) {
        const payload: {
          name: string;
          role?: StaffRole;
          staffScopes?: StaffScope[];
          staffTitle?: string | null;
          currentPassword?: string;
          password?: string;
        } = {
          name: trimmedName,
        };
        if (!isSelfEditing) {
          payload.role = form.role;
          payload.staffTitle = form.staffTitle.trim() || null;
          if (form.role === "staff") {
            payload.staffScopes = sanitizeStaffScopes(form.staffScopes);
          }
        }
        if (form.password) {
          payload.password = form.password;
          if (isSelfEditing) {
            payload.currentPassword = form.currentPassword;
          }
        }
        await api.patch(`/staff/${editing.id}`, payload);
        toast.success(t("staff_updated_toast"));
        if (isSelfEditing) {
          void reloadAuth();
        }
      } else {
        await api.post("/staff", {
          email: trimmedEmail,
          name: trimmedName,
          role: form.role,
          staffTitle: form.staffTitle.trim() || null,
          staffScopes:
            form.role === "staff" ? sanitizeStaffScopes(form.staffScopes) : undefined,
          password: form.password,
        });
        toast.success(t("staff_created_toast"));
      }
      setOpen(false);
      void load(false);
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleBan = async (member: StaffMember) => {
    if (currentUserId && member.id === currentUserId) return;
    const nextBanned = !member.banned;
    setTogglingBanId(member.id);
    try {
      await api.patch(`/staff/${member.id}`, { banned: nextBanned });
      toast.success(
        nextBanned ? t("staff_suspended_toast") : t("staff_reactivated_toast"),
      );
      void load(false);
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setTogglingBanId(null);
    }
  };

  const requestDelete = useCallback(
    (member: StaffMember) => {
      if (currentUserId && member.id === currentUserId) return;
      setDeleteTarget(member);
    },
    [currentUserId],
  );

  const requestDeleteFromEdit = useCallback(() => {
    if (!editing || (currentUserId && editing.id === currentUserId)) return;
    const target = editing;
    setOpen(false);
    setDeleteTarget(target);
  }, [editing, currentUserId]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/staff/${deleteTarget.id}`);
      toast.success(t("staff_deleted_toast"));
      setDeleteTarget(null);
      void load(false);
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setDeleting(false);
    }
  };

  const requestRevoke = useCallback((member: StaffMember) => {
    setRevokeTarget(member);
  }, []);

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await api.delete(`/staff/delegations/${revokeTarget.id}`);
      toast.success(t("staff_assistant_revoked_toast"));
      setRevokeTarget(null);
      void load(false);
    } catch (err) {
      toast.error(
        formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
      );
    } finally {
      setRevoking(false);
    }
  };

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
    load,
    t,
    lang,
    dir,
    me,
    currentUserId,
    activeTab,
    setActiveTab,
    rows,
    delegations,
    filteredRows,
    filteredDelegations,
    adminCount,
    staffCount,
    search,
    setSearch,
    roleFilter,
    setRoleFilter,
    activeFilterCount,
    hasAnyFilter,
    clearAllFilters,
    open,
    setOpen,
    editing,
    form,
    setForm,
    saving,
    assignDialogOpen,
    setAssignDialogOpen,
    editingDelegation,
    openAssignStudent,
    openEditDelegation,
    deleteTarget,
    setDeleteTarget,
    deleting,
    revokeTarget,
    setRevokeTarget,
    revoking,
    togglingBanId,
    openNew,
    openEdit,
    submit,
    toggleBan,
    requestDelete,
    requestDeleteFromEdit,
    confirmDelete,
    requestRevoke,
    confirmRevoke,
  };
}

export type StaffPageState = ReturnType<typeof useStaffPage>;
