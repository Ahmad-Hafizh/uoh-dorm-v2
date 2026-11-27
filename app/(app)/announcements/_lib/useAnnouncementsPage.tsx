import axios from "axios";
import React, { useEffect, useState, useMemo } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { Badge } from "@/components/ui/badge";
import { Megaphone, AlertTriangle, Bus, ShieldCheck, Calendar } from "lucide-react";
import { toast } from "sonner";
import { CategoryType, Announcement, NewAnnouncementForm } from "./types";
import { EMPTY_FORM } from "./constants";

export function useAnnouncementsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const [rows, setRows] = useState<Announcement[]>([]);
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NewAnnouncementForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [acknowledging, setAcknowledging] = useState<string | null>(null);
  const [activeAnnouncement, setActiveAnnouncement] = useState<Announcement | null>(null);
  // Search & Filter state
  const [search, setSearch] = useState("");
  const [tabFilter, setTabFilter] = useState<"all" | "pinned" | "forms" | "urgent">("all");
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | "ALL">("ALL");
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const load = async () => {
    try {
      const res = await api.get("/announcements");
      setRows(res.data);
      setLoaded(true);
    } catch (e) {
      if (loaded)
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  const markSeen = async (a: Announcement) => {
    if (isStaff || a.has_seen) return;
    setRows((prev) => prev.map((row) => (row.id === a.id ? { ...row, has_seen: true } : row)));
    setActiveAnnouncement((prev) => (prev?.id === a.id ? { ...prev, has_seen: true } : prev));
    try {
      await api.post(`/announcements/${a.id}/seen`);
      await refreshNotifications();
    } catch {
      /* Keep optimistic state; next load reconciles. */
    }
  };
  const markAllSeen = async () => {
    if (isStaff) return;
    setRows((prev) => prev.map((row) => ({ ...row, has_seen: true })));
    await markRead("announcements");
  };
  const openAnnouncement = (a: Announcement) => {
    setActiveAnnouncement(a);
    void markSeen(a);
  };
  const toggleExpand = (id: string) => {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  const togglePin = async (a: Announcement) => {
    try {
      await api.patch(`/announcements/${a.id}`, { pinned: !a.pinned });
      toast.success(!a.pinned ? t("pinned_success") : t("unpinned_success"));
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const handleAcknowledge = async (id: string) => {
    setAcknowledging(id);
    try {
      await api.post(`/announcements/${id}/acknowledge`);
      toast.success(t("acknowledged_success"));
      setActiveAnnouncement((prev) =>
        prev?.id === id ? { ...prev, has_acknowledged: true, has_seen: true } : prev,
      );
      await load();
      await refreshNotifications();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setAcknowledging(null);
    }
  };
  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  };
  const openEdit = (a: Announcement) => {
    setEditingId(a.id);
    setForm({
      title_en: a.title_en,
      title_ar: a.title_ar,
      body_en: a.body_en,
      body_ar: a.body_ar,
      category: (a.category as CategoryType) || "GENERAL",
      attachment_file_ids: a.attachment_file_ids ? [...a.attachment_file_ids] : [],
      pinned: Boolean(a.pinned),
    });
    setOpen(true);
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/announcements/${editingId}`, form);
        toast.success(t("updated_success"));
      } else {
        await api.post("/announcements", form);
        toast.success("Published");
      }
      setOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  const del = async (id: string) => {
    if (!window.confirm("Delete announcement?")) return;
    try {
      await api.delete(`/announcements/${id}`);
      toast.success("Deleted");
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const filteredRows = useMemo(() => {
    return rows.filter((a) => {
      // 1. Tab filter
      if (tabFilter === "pinned" && !a.pinned) return false;
      if (tabFilter === "forms" && !a.form_id) return false;
      if (tabFilter === "urgent" && a.category !== "URGENT") return false;

      // 2. Category Dropdown filter
      if (selectedCategory !== "ALL" && a.category !== selectedCategory) return false;

      // 3. Search query filter
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchEn =
          a.title_en?.toLowerCase().includes(q) || a.body_en?.toLowerCase().includes(q);
        const matchAr =
          a.title_ar?.toLowerCase().includes(q) || a.body_ar?.toLowerCase().includes(q);
        if (!matchEn && !matchAr) return false;
      }
      return true;
    });
  }, [rows, tabFilter, selectedCategory, search]);
  const removeAttachment = (fileId: string) => {
    setForm((prev) => ({
      ...prev,
      attachment_file_ids: prev.attachment_file_ids.filter((id) => id !== fileId),
    }));
  };
  const renderCategoryBadge = (category: string) => {
    switch (category) {
      case "URGENT":
        return (
          <Badge
            variant="outline"
            className="bg-red-50 text-red-700 border-red-200 gap-1 font-medium text-[11px]"
          >
            <AlertTriangle className="h-3 w-3 text-red-600" />
            {t("cat_urgent")}
          </Badge>
        );
      case "TRANSPORT":
        return (
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-800 border-amber-200 gap-1 font-medium text-[11px]"
          >
            <Bus className="h-3 w-3 text-amber-600" />
            {t("cat_transport")}
          </Badge>
        );
      case "IMMIGRATION":
        return (
          <Badge
            variant="outline"
            className="bg-blue-50 text-blue-700 border-blue-200 gap-1 font-medium text-[11px]"
          >
            <ShieldCheck className="h-3 w-3 text-blue-600" />
            {t("cat_immigration")}
          </Badge>
        );
      case "EVENT":
        return (
          <Badge
            variant="outline"
            className="bg-purple-50 text-purple-700 border-purple-200 gap-1 font-medium text-[11px]"
          >
            <Calendar className="h-3 w-3 text-purple-600" />
            {t("cat_event")}
          </Badge>
        );
      case "GENERAL":
      default:
        return (
          <Badge
            variant="outline"
            className="bg-slate-50 text-slate-700 border-slate-200 gap-1 font-medium text-[11px]"
          >
            <Megaphone className="h-3 w-3 text-slate-500" />
            {t("cat_general")}
          </Badge>
        );
    }
  };

  return {
    loaded,
    t,
    lang,
    user,
    markRead,
    isStaff,
    rows,
    setRows,
    open,
    setOpen,
    editingId,
    setEditingId,
    form,
    setForm,
    saving,
    setSaving,
    acknowledging,
    setAcknowledging,
    search,
    setSearch,
    tabFilter,
    setTabFilter,
    selectedCategory,
    setSelectedCategory,
    expandedCards,
    setExpandedCards,
    load,
    toggleExpand,
    togglePin,
    handleAcknowledge,
    openNew,
    openEdit,
    submit,
    del,
    filteredRows,
    removeAttachment,
    renderCategoryBadge,
    activeAnnouncement,
    setActiveAnnouncement,
    openAnnouncement,
    markSeen,
    markAllSeen,
  };
}

export type AnnouncementsPageState = ReturnType<typeof useAnnouncementsPage>;
