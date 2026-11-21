import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { DashboardData } from "./adminDashboard";

export function useAdminDashboard() {
  const { t, lang } = useI18n();
  const [error, setError] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  useEffect(() => {
    api
      .get("/dashboard/admin")
      .then((r) => setData(r.data))
      .catch(() => setError(true));
  }, []);

  return { t, lang, error, setError, data, setData };
}

export type AdminDashboardState = ReturnType<typeof useAdminDashboard>;
