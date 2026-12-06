import axios from "axios";
import React, { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { toast } from "sonner";
import { CategoryType, Announcement, NewAnnouncementForm } from "./types";
import { EMPTY_FORM } from "./constants";

const CATEGORY_BADGE_MAP: Record<string, { tone: StatusTone; key: string }> = {
  URGENT: { tone: "destructive", key: "cat_urgent" },
  TRANSPORT: { tone: "warning", key: "cat_transport" },
  IMMIGRATION: { tone: "info", key: "cat_immigration" },
  EVENT: { tone: "success", key: "cat_event" },
  GENERAL: { tone: "neutral", key: "cat_general" },
};

export function useAnnouncementsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const [rows, setRows] = useState<Announcement[]>([]);
  // true once the first load settled; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const loadedRef = useRef(false);
  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NewAnnouncementForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [acknowledging, setAcknowledging] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [markingAllSeen, setMarkingAllSeen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState<Announcement | null>(null);
  // Search & Filter state
  const [search, setSearch] = useState("");
  const [tabFilter, setTabFilter] = useState<"all" | "pinned" | "forms" | "urgent">("all");
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | "ALL">("ALL");
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const res = await api.get("/announcements");
      setRows(res.data);
      setLoadError(null);
      setLoaded(true);
    } catch (e) {
      const errMsg = formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined);
      if (!loadedRef.current) {
        setLoadError(errMsg);
        setLoaded(true);
      } else {
        toast.error(errMsg);
      }
    }
  }, []);

  const retryLoad = useCallback(async () => {
    setRetrying(true);
    try {
      await load();
    } finally {
      setRetrying(false);
    }
  }, [load]);

  useEffect(() => {
    void load();
  }, [user, load]);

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
    setMarkingAllSeen(true);
    try {
      setRows((prev) => prev.map((row) => ({ ...row, has_seen: true })));
      await markRead("announcements");
    } finally {
      setMarkingAllSeen(false);
    }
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
    setPinningId(a.id);
    try {
      await api.patch(`/announcements/${a.id}`, { pinned: !a.pinned });
      toast.success(!a.pinned ? t("pinned_success") : t("unpinned_success"));
      await load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setPinningId(null);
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
        toast.success(t("ann_published_toast"));
      }
      setOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/announcements/${deleteTarget.id}`);
      toast.success(t("ann_deleted_toast"));
      setDeleteTarget(null);
      await load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setDeleting(false);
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
    const config = CATEGORY_BADGE_MAP[category] || CATEGORY_BADGE_MAP.GENERAL;
    return <StatusBadge tone={config.tone} label={t(config.key)} />;
  };

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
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
    pinningId,
    markingAllSeen,
    deleteTarget,
    setDeleteTarget,
    deleting,
    confirmDelete,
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
