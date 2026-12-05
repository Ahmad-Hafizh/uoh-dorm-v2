import axios from "axios";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { ComplaintPriority, ComplaintCategory, Complaint, StaffUser } from "./types";

const POLL_INTERVAL_MS = 15_000;

export function useComplaintsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const isAdmin = !!user && user.role === "admin";
  // Data states
  const [rows, setRows] = useState<Complaint[]>([]);
  // true once the first load settled; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(false);
  // Filters & Views
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  // Modals
  const [openNew, setOpenNew] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Complaint | null>(null);
  const selectedTicketIdRef = useRef<string | null>(null);
  const loadedRef = useRef(false);
  useEffect(() => {
    selectedTicketIdRef.current = selectedTicket?.id ?? null;
  }, [selectedTicket]);
  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);
  const [openCategoriesModal, setOpenCategoriesModal] = useState(false);
  // New ticket form
  const [form, setForm] = useState<{
    category_id: string;
    title: string;
    description: string;
    location_details: string;
    priority: ComplaintPriority;
    attachments: string[];
  }>({
    category_id: "",
    title: "",
    description: "",
    location_details: "",
    priority: "MEDIUM",
    attachments: [],
  });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      if (!silent) setLoading(true);
      try {
        const [{ data: cData }, { data: catData }] = await Promise.all([
          api.get<Complaint[]>("/complaints"),
          api.get<ComplaintCategory[]>("/complaint-categories").catch(() => ({ data: [] })),
        ]);
        setRows(cData);
        setLoadError(null);
        setLoaded(true);
        const cats: ComplaintCategory[] = catData || [];
        setCategories(cats);
        const firstActive = cats.find((c) => c.is_active) ?? cats[0];
        if (firstActive) {
          setForm((prev) => (prev.category_id ? prev : { ...prev, category_id: firstActive.id }));
        }

        if (isStaff && !silent) {
          api
            .get("/complaints/assignees")
            .then((r) => setStaffList(r.data || []))
            .catch(() => {});
        }
      } catch (e) {
        const errMsg = formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined);
        if (!loadedRef.current) {
          setLoadError(errMsg);
          setLoaded(true);
        } else if (!silent) {
          toast.error(errMsg);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isStaff],
  );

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
    if (!user) return;

    const refreshLive = () => {
      if (document.visibilityState !== "visible") return;
      void load({ silent: true });
      const activeId = selectedTicketIdRef.current;
      if (activeId) {
        api
          .get<Complaint>(`/complaints/${activeId}`)
          .then(({ data }) => {
            if (selectedTicketIdRef.current === activeId) {
              setSelectedTicket(data);
            }
          })
          .catch(() => {});
      }
    };

    const timer = window.setInterval(refreshLive, POLL_INTERVAL_MS);
    window.addEventListener("focus", refreshLive);
    document.addEventListener("visibilitychange", refreshLive);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshLive);
      document.removeEventListener("visibilitychange", refreshLive);
    };
  }, [user, load]);
  // Submit new ticket
  const submitTicket = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.category_id && categories.length > 0) {
      toast.error(t("complaints_select_category_error"));
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/complaints", form);
      toast.success(t("ticket_submitted"));
      setOpenNew(false);
      setForm({
        category_id: categories[0]?.id || "",
        title: "",
        description: "",
        location_details: "",
        priority: "MEDIUM",
        attachments: [],
      });
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSubmitting(false);
    }
  };
  // Filter complaints
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && r.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && r.category_id !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = (r.title || "").toLowerCase().includes(q);
        const matchNumber = (r.ticket_number || "").toLowerCase().includes(q);
        const matchLoc = (r.location_details || "").toLowerCase().includes(q);
        const matchStudent = (r.student_name || "").toLowerCase().includes(q);
        if (!matchTitle && !matchNumber && !matchLoc && !matchStudent) return false;
      }
      return true;
    });
  }, [rows, statusFilter, priorityFilter, categoryFilter, search]);
  const openTicketDetail = async (ticket: Complaint) => {
    try {
      const { data } = await api.get(`/complaints/${ticket.id}`);
      setSelectedTicket(data);
    } catch {
      setSelectedTicket(ticket);
    }
  };
  const refreshCurrentTicket = async (id: string, updated?: Complaint) => {
    if (updated) {
      setRows((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
      setSelectedTicket((prev) =>
        prev && prev.id === updated.id
          ? { ...prev, ...updated, messages: updated.messages ?? prev.messages }
          : prev,
      );
    }
    const [detailResult] = await Promise.allSettled([
      api.get<Complaint>(`/complaints/${id}`),
      load({ silent: true }),
    ]);
    if (detailResult.status === "fulfilled") {
      const fresh = detailResult.value.data;
      setSelectedTicket((prev) => (prev && prev.id === id ? fresh : prev));
      setRows((prev) => prev.map((r) => (r.id === fresh.id ? { ...r, ...fresh } : r)));
    }
  };

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
    t,
    lang,
    user,
    isStaff,
    isAdmin,
    rows,
    setRows,
    categories,
    setCategories,
    staffList,
    setStaffList,
    loading,
    setLoading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    categoryFilter,
    setCategoryFilter,
    viewMode,
    setViewMode,
    openNew,
    setOpenNew,
    selectedTicket,
    setSelectedTicket,
    openCategoriesModal,
    setOpenCategoriesModal,
    form,
    setForm,
    submitting,
    setSubmitting,
    load,
    submitTicket,
    filteredRows,
    openTicketDetail,
    refreshCurrentTicket,
  };
}

export type ComplaintsPageState = ReturnType<typeof useComplaintsPage>;
