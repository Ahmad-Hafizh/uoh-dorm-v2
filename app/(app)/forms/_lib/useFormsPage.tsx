import axios from "axios";
import { useEffect, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { toast } from "sonner";
import { FormRecord } from "./types";

export function useFormsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const [rows, setRows] = useState<FormRecord[]>([]);
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [openBuilder, setOpenBuilder] = useState(false);
  const [editing, setEditing] = useState<FormRecord | null>(null);
  const [openFill, setOpenFill] = useState<FormRecord | null>(null);
  const [openResponses, setOpenResponses] = useState<FormRecord | null>(null);
  const load = async () => {
    try {
      const res = await api.get("/forms");
      setRows(res.data);
      setLoaded(true);
      refreshNotifications();
    } catch (e) {
      if (loaded)
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (typeof window === "undefined" || rows.length === 0) return;
    const formId = new URLSearchParams(window.location.search).get("formId");
    if (!formId) return;
    const target = rows.find((f) => f.id === formId);
    if (target) {
      if (isStaff) {
        setOpenResponses(target);
      } else {
        const isClosed = Boolean(
          target.is_closed ||
            (target.closes_at && new Date(target.closes_at).getTime() < Date.now()),
        );
        if (!isClosed) {
          setOpenFill(target);
        }
      }
    }
  }, [rows, isStaff]);
  const openNew = () => {
    setEditing(null);
    setOpenBuilder(true);
  };
  const openEdit = (f: FormRecord) => {
    setEditing(f);
    setOpenBuilder(true);
  };
  const del = async (id: string) => {
    if (!window.confirm("Delete this form?")) return;
    try {
      await api.delete(`/forms/${id}`);
      toast.success("Deleted");
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const clone = async (f: FormRecord) => {
    try {
      await api.post(`/forms/${f.id}/clone`);
      toast.success(t("form_cloned"));
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const toggleActive = async (f: FormRecord) => {
    try {
      await api.patch(`/forms/${f.id}`, { is_active: !f.is_active });
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  return {
    loaded,
    t,
    lang,
    user,
    refreshNotifications,
    isStaff,
    rows,
    setRows,
    openBuilder,
    setOpenBuilder,
    editing,
    setEditing,
    openFill,
    setOpenFill,
    openResponses,
    setOpenResponses,
    load,
    openNew,
    openEdit,
    del,
    clone,
    toggleActive,
  };
}

export type FormsPageState = ReturnType<typeof useFormsPage>;
