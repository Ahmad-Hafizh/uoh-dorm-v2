import axios from "axios";
import { useCallback, useEffect, useState, useMemo } from "react";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { toast } from "sonner";
import { DashboardData } from "./studentDashboard";

const POLL_INTERVAL_MS = 30_000;

export function useStudentDashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();
  const [error, setError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Dismissed document notification cards
  const [dismissedDocIds, setDismissedDocIds] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("dismissed_doc_updates");
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const handleDismiss = (docId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const updated = [...dismissedDocIds, docId];
    setDismissedDocIds(updated);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("dismissed_doc_updates", JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };
  const load = useCallback(async (silent = false) => {
    try {
      const r = await api.get<DashboardData>("/dashboard/student");
      setData(r.data);
      setError(false);
      setErrorDetail(null);
    } catch (e) {
      if (!silent) {
        setError(true);
        const detail = axios.isAxiosError(e)
          ? (e.response?.data as { detail?: string } | undefined)?.detail
          : undefined;
        setErrorDetail(detail ?? null);
      }
    }
  }, []);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(false);
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  useEffect(() => {
    void load(false);
    const refreshLive = () => {
      if (document.visibilityState === "visible") {
        void load(true);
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
  }, [load]);
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const handleAcknowledge = async (id: string) => {
    setAcknowledgingId(id);
    try {
      await api.post(`/announcements/${id}/acknowledge`);
      toast.success(t("acknowledged_success"));
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          recent_announcements: prev.recent_announcements.map((a) =>
            a.id === id
              ? {
                  ...a,
                  has_acknowledged: true,
                  acknowledged_count: (a.acknowledged_count || 0) + 1,
                }
              : a,
          ),
        };
      });
      void refreshNotifications();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setAcknowledgingId(null);
    }
  };
  // Smart Filtering for Document Updates
  const filteredDocUpdates = useMemo(() => {
    if (!data?.document_updates) return [];
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    return data.document_updates.filter((doc) => {
      // 1. Exclude dismissed
      if (dismissedDocIds.includes(doc.id)) return false;

      const normStatus = (doc.status || "").toLowerCase();

      // 2. Never show cancelled in dashboard
      if (normStatus === "cancelled") return false;

      // 3. Active requests (pending or in_progress)
      if (normStatus === "pending" || normStatus === "in_progress") return true;

      // 4. Unread updates
      if (doc.is_unread) return true;

      // 5. Completed requests with result file within last 7 days
      if (normStatus === "completed" && doc.result_file_id) {
        const docTime = new Date(doc.updated_at || doc.created_at).getTime();
        if (docTime >= sevenDaysAgo) return true;
      }

      return false;
    });
  }, [data?.document_updates, dismissedDocIds]);
  // Hard limit: Show top 2 items only
  const visibleDocUpdates = filteredDocUpdates.slice(0, 2);
  const extraDocCount = filteredDocUpdates.length - visibleDocUpdates.length;

  return {
    t,
    lang,
    user,
    error,
    errorDetail,
    setError,
    refreshing,
    reload,
    data,
    setData,
    dismissedDocIds,
    setDismissedDocIds,
    handleDismiss,
    acknowledgingId,
    setAcknowledgingId,
    handleAcknowledge,
    filteredDocUpdates,
    visibleDocUpdates,
    extraDocCount,
  };
}

export type StudentDashboardState = ReturnType<typeof useStudentDashboard>;
