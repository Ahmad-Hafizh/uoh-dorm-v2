import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { DashboardData } from "./adminDashboard";

const POLL_INTERVAL_MS = 30_000;

export function useAdminDashboard() {
  const { t, lang } = useI18n();
  const [error, setError] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);

  const load = useCallback(async (silent = false) => {
    try {
      const r = await api.get<DashboardData>("/dashboard/admin");
      setData(r.data);
      setError(false);
    } catch {
      if (!silent) setError(true);
    }
  }, []);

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

  return { t, lang, error, setError, data, setData };
}

export type AdminDashboardState = ReturnType<typeof useAdminDashboard>;
