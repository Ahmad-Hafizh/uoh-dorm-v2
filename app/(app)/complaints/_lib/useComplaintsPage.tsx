import axios from "axios";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { toast } from "sonner";
import { ComplaintPriority, ComplaintCategory, Complaint, StaffUser } from "./types";

const POLL_INTERVAL_MS = 15_000;

export type ComplaintKpiFilter = "NONE" | "OPEN" | "URGENT_HIGH" | "UNASSIGNED";

function getRiyadhYearMonth(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${year}-${month}`;
}

function todayRiyadhStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function useComplaintsPage() {
  const { t, lang } = useI18n();
  const { user, hasAnyScope, hasScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const isStaff =
    workspaceMode === "staff" && hasAnyScope(["complaints:read", "complaints:manage"]);
  const canManageComplaints = workspaceMode === "staff" && hasScope("complaints:manage");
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
  const [statusFilter, setStatusFilterState] = useState("ALL");
  const [priorityFilter, setPriorityFilterState] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [kpiFilter, setKpiFilter] = useState<ComplaintKpiFilter>("NONE");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");

  const setStatusFilter = useCallback((v: string) => {
    setKpiFilter("NONE");
    setStatusFilterState(v);
  }, []);

  const setPriorityFilter = useCallback((v: string) => {
    setKpiFilter("NONE");
    setPriorityFilterState(v);
  }, []);

  const resetFilters = useCallback(() => {
    setKpiFilter("NONE");
    setStatusFilterState("ALL");
    setPriorityFilterState("ALL");
    setCategoryFilter("ALL");
  }, []);

  const toggleKpiFilter = useCallback((target: ComplaintKpiFilter | "RESOLVED") => {
    if (target === "RESOLVED") {
      setKpiFilter("NONE");
      setPriorityFilterState("ALL");
      setStatusFilterState((prev) => (prev === "RESOLVED" ? "ALL" : "RESOLVED"));
      return;
    }
    setStatusFilterState("ALL");
    setPriorityFilterState("ALL");
    setKpiFilter((prev) => (prev === target ? "NONE" : target));
  }, []);
  // Modals
  const [openNew, setOpenNew] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Complaint | null>(null);
  const [detailMode, setDetailMode] = useState<"details" | "chat">("details");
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
          api.get<Complaint[]>("/complaints", {
            params: isStaff ? { view: "staff" } : undefined,
          }),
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
  // Staff/Admin KPI statistics
  const staffStats = useMemo(() => {
    const currentMonth = getRiyadhYearMonth(new Date());
    let pending = 0;
    let inProgress = 0;
    let urgent = 0;
    let high = 0;
    let unassigned = 0;
    let resolvedMonth = 0;

    for (const r of rows) {
      const isOpen = r.status !== "RESOLVED" && r.status !== "REJECTED";
      if (r.status === "PENDING") pending += 1;
      else if (r.status === "ASSIGNED" || r.status === "IN_PROGRESS") inProgress += 1;

      if (isOpen) {
        if (r.priority === "URGENT") urgent += 1;
        else if (r.priority === "HIGH") high += 1;
        if (!r.assigned_to_id) unassigned += 1;
      }

      if (r.status === "RESOLVED") {
        const refDate = new Date(r.updated_at || r.created_at);
        if (!isNaN(refDate.getTime()) && getRiyadhYearMonth(refDate) === currentMonth) {
          resolvedMonth += 1;
        }
      }
    }

    return {
      open: pending + inProgress,
      pending,
      inProgress,
      urgentHigh: urgent + high,
      urgent,
      high,
      unassigned,
      resolvedMonth,
    };
  }, [rows]);

  // Filter complaints
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const isOpen = r.status !== "RESOLVED" && r.status !== "REJECTED";
      if (kpiFilter === "OPEN" && !isOpen) return false;
      if (kpiFilter === "URGENT_HIGH" && (!isOpen || (r.priority !== "URGENT" && r.priority !== "HIGH"))) {
        return false;
      }
      if (kpiFilter === "UNASSIGNED" && (!isOpen || !!r.assigned_to_id)) return false;

      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && r.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && r.category_id !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = (r.title || "").toLowerCase().includes(q);
        const matchNumber = (r.ticket_number || "").toLowerCase().includes(q);
        const matchLoc = (r.location_details || "").toLowerCase().includes(q);
        const matchRoom = (r.student_room || "").toLowerCase().includes(q);
        const matchStudent = (r.student_name || "").toLowerCase().includes(q);
        const matchCat = (r.category_name || "").toLowerCase().includes(q);
        if (!matchTitle && !matchNumber && !matchLoc && !matchRoom && !matchStudent && !matchCat) {
          return false;
        }
      }
      return true;
    });
  }, [rows, kpiFilter, statusFilter, priorityFilter, categoryFilter, search]);

  const handleExportCsv = useCallback(() => {
    const csvRows: string[][] = [
      ["Ticket #", "Issue", "Room", "Category", "Student", "Priority", "Status", "Assigned", "Date"],
      ...filteredRows.map((r) => [
        r.ticket_number || "",
        r.title || "",
        r.location_details?.trim() || r.student_room || "",
        r.category_name || "",
        r.student_name || "",
        r.priority || "",
        r.status || "",
        r.assigned_to_name || "",
        r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : "",
      ]),
    ];
    const sanitizeCsvCell = (val: unknown) => {
      const s = String(val ?? "");
      const safe = /^(?:[\s]*[=+\-@]|[\t\r\n])/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = csvRows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uoh-dorm-complaints-${todayRiyadhStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredRows]);
  const openTicketDetail = async (ticket: Complaint, mode: "details" | "chat" = "details") => {
    setDetailMode(mode);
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
    canManageComplaints,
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
    kpiFilter,
    toggleKpiFilter,
    resetFilters,
    staffStats,
    handleExportCsv,
    viewMode,
    setViewMode,
    openNew,
    setOpenNew,
    selectedTicket,
    setSelectedTicket,
    detailMode,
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
