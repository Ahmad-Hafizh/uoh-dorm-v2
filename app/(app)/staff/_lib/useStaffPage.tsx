import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { StaffFormValues, StaffMember, StaffRole, StaffRoleFilter } from "./types";
import { EMPTY_STAFF_FORM, STAFF_PASSWORD_MIN_LENGTH } from "./constants";

function normalizeRole(role: string | undefined): StaffRole {
  return role?.toLowerCase() === "admin" ? "admin" : "staff";
}

export function useStaffPage() {
  const { t, lang, dir } = useI18n();
  const { user: me, reload: reloadAuth } = useAuth();

  const [rows, setRows] = useState<StaffMember[]>([]);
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

  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currentUserId = me ? me.id : null;

  const fetchStaff = useCallback(async () => {
    const res = await api.get("/staff");
    const raw = Array.isArray(res.data) ? res.data : [];
    return raw.map((item: StaffMember) => ({
      ...item,
      role: normalizeRole(item.role),
    }));
  }, []);

  const load = useCallback(
    async (isRetry = false) => {
      try {
        const normalized = await fetchStaff();
        setRows(normalized);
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
        const normalized = await fetchStaff();
        if (!active) return;
        setRows(normalized);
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
        r.email.toLowerCase().includes(query)
      );
    });
  }, [rows, roleFilter, search]);

  const activeFilterCount = roleFilter !== "all" ? 1 : 0;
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
    setEditing(r);
    setForm({
      email: r.email,
      name: r.name,
      role: normalizeRole(r.role),
      currentPassword: "",
      password: "",
    });
    setOpen(true);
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
          currentPassword?: string;
          password?: string;
        } = {
          name: trimmedName,
        };
        if (!isSelfEditing) {
          payload.role = form.role;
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

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
    t,
    lang,
    dir,
    me,
    currentUserId,
    rows,
    filteredRows,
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
    deleteTarget,
    setDeleteTarget,
    deleting,
    openNew,
    openEdit,
    submit,
    requestDelete,
    requestDeleteFromEdit,
    confirmDelete,
  };
}

export type StaffPageState = ReturnType<typeof useStaffPage>;
