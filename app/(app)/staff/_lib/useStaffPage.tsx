import axios from "axios";
import { useEffect, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { StaffMember } from "./types";
import { EMPTY } from "./constants";

export function useStaffPage() {
  const { t } = useI18n();
  const { user: me } = useAuth();
  const [rows, setRows] = useState<StaffMember[]>([]);
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      setRows((await api.get("/staff")).data);
      setLoaded(true);
    } catch (e) {
      if (loaded)
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  useEffect(() => {
    load();
  }, []);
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
        toast.success("Updated");
      } else {
        await api.post("/staff", form);
        toast.success("Created");
      }
      setOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  const del = async (id: string) => {
    if (!window.confirm("Delete this account?")) return;
    try {
      await api.delete(`/staff/${id}`);
      toast.success("Deleted");
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const roleBadge = (role: string) => (
    <Badge
      className={
        role === "admin"
          ? "bg-primary text-primary-foreground hover:bg-primary uppercase text-[10px]"
          : "bg-sky-100 text-sky-800 hover:bg-sky-100 uppercase text-[10px]"
      }
    >
      {role}
    </Badge>
  );

  return {
    loaded,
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
    load,
    openNew,
    openEdit,
    submit,
    del,
    roleBadge,
  };
}

export type StaffPageState = ReturnType<typeof useStaffPage>;
