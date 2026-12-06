import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { ActivityRange, DashboardData } from "./adminDashboard";
import { DEFAULT_NOTES } from "@/app/(app)/permissions/_lib/constants";
import { isDefaultOrLegacyNote } from "@/app/(app)/permissions/_lib/utils";

const POLL_INTERVAL_MS = 30_000;

export function useAdminDashboard() {
  const { t, lang } = useI18n();
  const [error, setError] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [range, setRange] = useState<ActivityRange>("7d");
  const [rangeLoading, setRangeLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [defaultApprovalNote, setDefaultApprovalNote] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false, nextRange: ActivityRange = range) => {
      try {
        const r = await api.get<DashboardData>("/dashboard/admin", {
          params: { range: nextRange },
        });
        setData(r.data);
        setError(false);
      } catch {
        if (!silent) setError(true);
      }
    },
    [range],
  );

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(false, range);
    } finally {
      setRefreshing(false);
    }
  }, [load, range]);

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const r = await api.get<DashboardData>("/dashboard/admin", {
          params: { range },
        });
        if (!active) return;
        setData(r.data);
        setError(false);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setRangeLoading(false);
      }
    };
    void fetchInitial();
    api
      .get<{ default_approval_note?: string }>("/settings/permissions")
      .then((r) => {
        if (active && r.data?.default_approval_note) {
          setDefaultApprovalNote(r.data.default_approval_note);
        }
      })
      .catch(() => {
        // Fallback to localized default note
      });
    const refreshLive = () => {
      if (document.visibilityState === "visible") {
        void load(true, range);
      }
    };
    const timer = window.setInterval(refreshLive, POLL_INTERVAL_MS);
    window.addEventListener("focus", refreshLive);
    document.addEventListener("visibilitychange", refreshLive);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshLive);
      document.removeEventListener("visibilitychange", refreshLive);
    };
  }, [load, range]);

  const handleRangeChange = useCallback(
    (next: ActivityRange) => {
      if (next === range) return;
      setRangeLoading(true);
      setRange(next);
    },
    [range],
  );

  const runQuickAction = useCallback(
    async (id: string, fn: () => Promise<unknown>, successMessage: string) => {
      setBusyId(id);
      try {
        await fn();
        toast.success(successMessage);
        await load(true, range);
      } catch {
        toast.error(t("dash_action_failed"));
      } finally {
        setBusyId(null);
      }
    },
    [load, range, t],
  );

  const approvePermission = useCallback(
    (id: string) => {
      const currentNote = defaultApprovalNote?.trim();
      const noteToSend = isDefaultOrLegacyNote(currentNote)
        ? DEFAULT_NOTES[lang] || DEFAULT_NOTES.en
        : currentNote!;
      return runQuickAction(
        id,
        () =>
          api.patch(`/permissions/${id}`, {
            status: "APPROVED",
            admin_note: noteToSend,
          }),
        t("permission_approved_quick"),
      );
    },
    [defaultApprovalNote, lang, runQuickAction, t],
  );

  const resolveOverstay = useCallback(
    (id: string) =>
      runQuickAction(
        id,
        () => api.patch(`/permissions/${id}`, { status: "COMPLETED" }),
        t("dash_overstay_resolved"),
      ),
    [runQuickAction, t],
  );

  const approveDocumentRequest = useCallback(
    (id: string) =>
      runQuickAction(
        id,
        () => api.patch(`/documents/${id}`, { status: "APPROVED" }),
        t("dash_doc_approved"),
      ),
    [runQuickAction, t],
  );

  const resolveComplaint = useCallback(
    (id: string) =>
      runQuickAction(
        id,
        () => api.patch(`/complaints/${id}`, { status: "RESOLVED" }),
        t("dash_complaint_resolved"),
      ),
    [runQuickAction, t],
  );

  return {
    t,
    lang,
    error,
    setError,
    data,
    setData,
    range,
    setRange: handleRangeChange,
    rangeLoading,
    refreshing,
    reload,
    busyId,
    approvePermission,
    resolveOverstay,
    approveDocumentRequest,
    resolveComplaint,
  };
}

export type AdminDashboardState = ReturnType<typeof useAdminDashboard>;
