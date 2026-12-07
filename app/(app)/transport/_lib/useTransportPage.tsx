"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { api, API } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import type { ScheduleDayOfWeek } from "@/lib/schedule/time";
import {
  DEFAULT_BUS_CAPACITIES,
  DEFAULT_RETURN_WAVES,
  getRiyadhTodayDayOfWeek,
  parseBusCapacitiesCsv,
  parseWavesCsv,
  type TransportBucketMode,
  type TransportMode,
} from "@/lib/schedule/analytics-validation";
import type {
  TransportAnalyticsResponse,
  TransportBucketDto,
} from "@/lib/server/transport-analytics";
import type {
  AcademicTermDto,
  AcademicTermsListResponse,
  CampusDayOverrideDto,
} from "../../schedule/_lib/types";

export type TransportTab = "waves" | "compliance" | "overrides" | "terms";
export type ComplianceFilter =
  | "all"
  | "submitted"
  | "missing"
  | "bus_riders"
  | "self_transport"
  | "long_gap";

const FLEET_STORAGE_KEY = "uoh_transport_fleet_settings_v1";

interface StoredFleetSettings {
  waves: number[];
  busCapacities: number[];
}

function readStoredFleetSettings(): StoredFleetSettings {
  if (typeof window === "undefined") {
    return {
      waves: [...DEFAULT_RETURN_WAVES],
      busCapacities: [...DEFAULT_BUS_CAPACITIES],
    };
  }
  try {
    const raw = window.localStorage.getItem(FLEET_STORAGE_KEY);
    if (!raw) {
      return {
        waves: [...DEFAULT_RETURN_WAVES],
        busCapacities: [...DEFAULT_BUS_CAPACITIES],
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredFleetSettings>;
    const waves =
      Array.isArray(parsed.waves) && parsed.waves.length > 0 && parsed.waves.every((n) => Number.isInteger(n))
        ? parsed.waves
        : [...DEFAULT_RETURN_WAVES];
    const busCapacities =
      Array.isArray(parsed.busCapacities) &&
      parsed.busCapacities.length > 0 &&
      parsed.busCapacities.every((n) => Number.isInteger(n) && n > 0 && n <= 120)
        ? parsed.busCapacities
        : [...DEFAULT_BUS_CAPACITIES];
    return { waves, busCapacities };
  } catch {
    return {
      waves: [...DEFAULT_RETURN_WAVES],
      busCapacities: [...DEFAULT_BUS_CAPACITIES],
    };
  }
}

function todayRiyadhDateInput(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function useTransportPage() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const authLoading = user === null;
  const isStaff = Boolean(user && (user.role === "admin" || user.role === "staff"));
  const isAdmin = Boolean(user && user.role === "admin");

  const initialTab = useMemo<TransportTab>(() => {
    const raw = (searchParams.get("tab") ?? "").toLowerCase();
    if (raw === "compliance") return "compliance";
    if (raw === "overrides") return "overrides";
    if (raw === "terms") return "terms";
    return "waves";
  }, [searchParams]);

  const initialComplianceFilter = useMemo<ComplianceFilter>(() => {
    const raw = (searchParams.get("filter") ?? "").toLowerCase();
    if (
      raw === "submitted" ||
      raw === "missing" ||
      raw === "bus_riders" ||
      raw === "self_transport" ||
      raw === "long_gap"
    ) {
      return raw;
    }
    return "all";
  }, [searchParams]);

  const [tab, setTab] = useState<TransportTab>(initialTab);
  const [complianceFilter, setComplianceFilter] =
    useState<ComplianceFilter>(initialComplianceFilter);
  const [complianceSearch, setComplianceSearch] = useState("");

  const [terms, setTerms] = useState<AcademicTermDto[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>("");
  const [mode, setMode] = useState<TransportMode>("WEEKLY");
  const [day, setDay] = useState<ScheduleDayOfWeek>(() => getRiyadhTodayDayOfWeek(true));
  const [date, setDate] = useState<string>(() => todayRiyadhDateInput());
  const [building, setBuilding] = useState<string>("");
  const [bucketMode, setBucketMode] = useState<TransportBucketMode>("WAVE");

  const [fleetSettings, setFleetSettings] = useState<StoredFleetSettings>(() =>
    readStoredFleetSettings(),
  );

  const [analytics, setAnalytics] = useState<TransportAnalyticsResponse | null>(null);
  const [campusOverrides, setCampusOverrides] = useState<CampusDayOverrideDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const [drilldown, setDrilldown] = useState<{
    direction: "outbound" | "return";
    bucket: TransportBucketDto;
  } | null>(null);
  const [inspectStudentId, setInspectStudentId] = useState<string | null>(null);

  // Redirect students cleanly to /schedule
  useEffect(() => {
    if (!authLoading && user && !isStaff) {
      router.replace("/schedule");
    }
  }, [authLoading, isStaff, router, user]);

  const buildQueryString = useCallback(
    (includeLang = false) => {
      const params = new URLSearchParams();
      if (selectedTermId) params.set("termId", selectedTermId);
      params.set("mode", mode);
      if (mode === "DATE") {
        params.set("date", date);
      } else {
        params.set("day", day);
      }
      if (building) params.set("building", building);
      params.set("bucketMode", bucketMode);
      params.set("waves", fleetSettings.waves.join(","));
      params.set("busCapacities", fleetSettings.busCapacities.join(","));
      if (includeLang) params.set("lang", lang);
      return params.toString();
    },
    [
      bucketMode,
      building,
      date,
      day,
      fleetSettings.busCapacities,
      fleetSettings.waves,
      lang,
      mode,
      selectedTermId,
    ],
  );

  const fetchAll = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!isStaff) {
        setLoading(false);
        return;
      }
      if (!opts.silent) setRefreshing(true);
      try {
        const qs = buildQueryString(false);
        const ovQs = selectedTermId ? `?termId=${encodeURIComponent(selectedTermId)}` : "";
        const [termsRes, analyticsRes, overridesRes] = await Promise.all([
          api.get<AcademicTermsListResponse>("/academic-terms"),
          api.get<TransportAnalyticsResponse>(`/schedules/transport-analytics?${qs}`),
          api.get<{ overrides: CampusDayOverrideDto[] }>(`/schedules/overrides${ovQs}`),
        ]);
        setTerms(termsRes.data.terms);
        setAnalytics(analyticsRes.data);
        setCampusOverrides(overridesRes.data.overrides ?? []);
        setError(false);
        setErrorDetail(null);
      } catch (e) {
        setError(true);
        const detail = axios.isAxiosError(e)
          ? (e.response?.data as { detail?: string } | undefined)?.detail
          : undefined;
        setErrorDetail(detail ?? null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildQueryString, isStaff, selectedTermId],
  );

  useEffect(() => {
    if (authLoading || !isStaff) return;
    let active = true;
    (async () => {
      if (!active) return;
      await fetchAll({ silent: true });
    })();
    return () => {
      active = false;
    };
  }, [authLoading, fetchAll, isStaff]);

  const updateFleetSettings = useCallback(
    (wavesRaw: string, capacitiesRaw: string): boolean => {
      const parsedWaves = parseWavesCsv(wavesRaw);
      if (!parsedWaves) {
        toast.error(t("trans_err_invalid_waves"));
        return false;
      }
      const parsedCaps = parseBusCapacitiesCsv(capacitiesRaw);
      if (!parsedCaps) {
        toast.error(t("trans_err_invalid_capacities"));
        return false;
      }
      const next: StoredFleetSettings = { waves: parsedWaves, busCapacities: parsedCaps };
      setFleetSettings(next);
      try {
        window.localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      toast.success(t("trans_settings_saved"));
      return true;
    },
    [t],
  );

  const resetFleetSettings = useCallback(() => {
    const next: StoredFleetSettings = {
      waves: [...DEFAULT_RETURN_WAVES],
      busCapacities: [...DEFAULT_BUS_CAPACITIES],
    };
    setFleetSettings(next);
    try {
      window.localStorage.removeItem(FLEET_STORAGE_KEY);
    } catch {
      // Ignore
    }
    toast.success(t("trans_settings_reset"));
  }, [t]);

  const handleExportExcel = useCallback(() => {
    const qs = buildQueryString(true);
    const url = `${API}/schedules/transport-analytics/export?${qs}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, [buildQueryString]);

  const handleSelectMatrixDay = useCallback((targetDay: ScheduleDayOfWeek) => {
    setMode("WEEKLY");
    setDay(targetDay);
  }, []);

  const effectiveTab: TransportTab = !isAdmin && tab === "terms" ? "waves" : tab;

  return {
    t,
    lang,
    dir,
    user,
    authLoading,
    isStaff,
    isAdmin,
    tab: effectiveTab,
    setTab,
    complianceFilter,
    setComplianceFilter,
    complianceSearch,
    setComplianceSearch,
    terms,
    selectedTermId,
    setSelectedTermId,
    mode,
    setMode,
    day,
    setDay,
    date,
    setDate,
    building,
    setBuilding,
    bucketMode,
    setBucketMode,
    fleetSettings,
    updateFleetSettings,
    resetFleetSettings,
    analytics,
    campusOverrides,
    loading,
    refreshing,
    error,
    errorDetail,
    reload: () => fetchAll({ silent: false }),
    handleExportExcel,
    handleSelectMatrixDay,
    drilldown,
    setDrilldown,
    inspectStudentId,
    setInspectStudentId,
  };
}

export type TransportPageState = ReturnType<typeof useTransportPage>;
