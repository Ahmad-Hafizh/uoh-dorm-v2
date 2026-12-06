import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { StaffMember } from "./types";
import { EMPTY } from "./constants";

export function useStaffPage() {
  const { t } = useI18n();
  const { user: me } = useAuth();
  const [rows, setRows] = useState<StaffMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const hasLoadedDataRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (isRetry = false) => {
      try {
        const res = await api.get("/staff");
        setRows(Array.isArray(res.data) ? res.data : []);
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
    [t],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const retryLoad = useCallback(() => {
    setRetrying(true);
    void load(true);
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
    setOpen(true);
  };

  const openEdit = (r: StaffMember) => {
    setEditing(r);
    setForm({ email: r.email, password: "", name: r.name, role: r.role });
    setOpen(true);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload: { name: string; role: string; password?: string } = {
          name: form.name,
          role: form.role,
        };
        if (form.password) payload.password = form.password;
        await api.patch(`/staff/${editing.id}`, payload);
        toast.success(t("staff_updated_toast"));
      } else {
        await api.post("/staff", form);
        toast.success(t("staff_created_toast"));
      }
      setOpen(false);
      void load(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = (member: StaffMember) => {
    setDeleteTarget(member);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/staff/${deleteTarget.id}`);
      toast.success(t("staff_deleted_toast"));
      setDeleteTarget(null);
      void load(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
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
    me,
    rows,
    setRows,
    open,
    setOpen,
    editing,
    setEditing,
    form,
    setForm,
    saving,
    setSaving,
    deleteTarget,
    setDeleteTarget,
    deleting,
    load,
    openNew,
    openEdit,
    submit,
    requestDelete,
    confirmDelete,
  };
}

export type StaffPageState = ReturnType<typeof useStaffPage>;
