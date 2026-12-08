"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { api, API, formatApiError } from "@/lib/api";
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
import type { TransportScheduleModeValue } from "@/lib/schedule/transport-config-validation";
import type {
  TransportAnalyticsResponse,
  TransportBucketDto,
} from "@/lib/server/transport-analytics";
import type {
  TransportBusDto,
  TransportConfigDto,
  TransportTripDto,
  TransportZoneDto,
} from "@/lib/server/transport-config";
import type { ExamTransportAnalyticsResponse } from "@/lib/server/exams";
import type {
  AcademicTermDto,
  AcademicTermsListResponse,
  CampusDayOverrideDto,
} from "../../schedule/_lib/types";

export type TransportTab = "waves" | "exams" | "compliance" | "fleet" | "overrides" | "terms";
export type ComplianceFilter =
  | "all"
  | "submitted"
  | "missing"
  | "bus_riders"
  | "self_transport"
  | "long_gap";

export interface TransportMasterConfigResponse {
  config: TransportConfigDto;
  zones: TransportZoneDto[];
  buses: TransportBusDto[];
  trips: TransportTripDto[];
}

interface WhatIfFleetOverride {
  waves: number[];
  busCapacities: number[];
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
    if (raw === "exams") return "exams";
    if (raw === "compliance") return "compliance";
    if (raw === "fleet") return "fleet";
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
  const [examDate, setExamDate] = useState<string>("");
  const [building, setBuilding] = useState<string>("");
  const [zoneId, setZoneId] = useState<string>("");
  const [bucketMode, setBucketMode] = useState<TransportBucketMode>("WAVE");

  const [whatIfOverride, setWhatIfOverride] = useState<WhatIfFleetOverride | null>(null);
  const [masterConfig, setMasterConfig] = useState<TransportMasterConfigResponse | null>(null);
  const [analytics, setAnalytics] = useState<TransportAnalyticsResponse | null>(null);
  const [examAnalytics, setExamAnalytics] = useState<ExamTransportAnalyticsResponse | null>(null);
  const [campusOverrides, setCampusOverrides] = useState<CampusDayOverrideDto[]>([]);
  const [switchingMode, setSwitchingMode] = useState(false);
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
      if (zoneId) params.set("zoneId", zoneId);
      params.set("bucketMode", bucketMode);
      if (whatIfOverride) {
        params.set("waves", whatIfOverride.waves.join(","));
        params.set("busCapacities", whatIfOverride.busCapacities.join(","));
      }
      if (includeLang) params.set("lang", lang);
      return params.toString();
    },
    [
      bucketMode,
      building,
      date,
      day,
      lang,
      mode,
      selectedTermId,
      whatIfOverride,
      zoneId,
    ],
  );

  const buildExamQueryString = useCallback(
    (includeLang = false) => {
      const params = new URLSearchParams();
      if (selectedTermId) params.set("termId", selectedTermId);
      if (examDate) params.set("date", examDate);
      if (zoneId) params.set("zoneId", zoneId);
      if (includeLang) params.set("lang", lang);
      return params.toString();
    },
    [examDate, lang, selectedTermId, zoneId],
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
        const examQs = buildExamQueryString(false);
        const ovQs = selectedTermId ? `?termId=${encodeURIComponent(selectedTermId)}` : "";
        const [termsRes, analyticsRes, overridesRes, configRes, examAnalyticsRes] =
          await Promise.all([
            api.get<AcademicTermsListResponse>("/academic-terms"),
            api.get<TransportAnalyticsResponse>(`/schedules/transport-analytics?${qs}`),
            api.get<{ overrides: CampusDayOverrideDto[] }>(`/schedules/overrides${ovQs}`),
            api.get<TransportMasterConfigResponse>("/transport/config"),
            api.get<ExamTransportAnalyticsResponse>(
              `/exams/transport-analytics${examQs ? `?${examQs}` : ""}`,
            ),
          ]);
        setTerms(termsRes.data.terms);
        setAnalytics(analyticsRes.data);
        setCampusOverrides(overridesRes.data.overrides ?? []);
        setMasterConfig(configRes.data);
        setExamAnalytics(examAnalyticsRes.data);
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
    [buildExamQueryString, buildQueryString, isStaff, selectedTermId],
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

  const handleSwitchTransportMode = useCallback(
    async (nextMode: TransportScheduleModeValue) => {
      if (!isAdmin || masterConfig?.config.activeMode === nextMode) return;
      setSwitchingMode(true);
      try {
        await api.patch("/transport/config", { activeMode: nextMode });
        toast.success(t("trans_cfg_saved_toast"));
        await fetchAll({ silent: false });
      } catch (e) {
        toast.error(
          formatApiError(
            axios.isAxiosError(e)
              ? (e.response?.data as { detail?: string } | undefined)?.detail
              : undefined,
          ),
        );
      } finally {
        setSwitchingMode(false);
      }
    },
    [fetchAll, isAdmin, masterConfig?.config.activeMode, t],
  );

  const fleetSettings = useMemo(
    () => ({
      waves: whatIfOverride?.waves ?? analytics?.filters.waves ?? [...DEFAULT_RETURN_WAVES],
      busCapacities:
        whatIfOverride?.busCapacities ??
        analytics?.filters.busCapacities ??
        [...DEFAULT_BUS_CAPACITIES],
    }),
    [analytics?.filters, whatIfOverride],
  );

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
      setWhatIfOverride({ waves: parsedWaves, busCapacities: parsedCaps });
      toast.success(t("trans_settings_saved"));
      return true;
    },
    [t],
  );

  const resetFleetSettings = useCallback(() => {
    setWhatIfOverride(null);
    toast.success(t("trans_settings_reset"));
  }, [t]);

  const activeOperationalMode: TransportScheduleModeValue =
    masterConfig?.config.activeMode ?? "REGULAR";

  const handleExportExcel = useCallback(() => {
    if (activeOperationalMode === "EXAM") {
      const qs = buildExamQueryString(true);
      const url = `${API}/exams/transport-analytics/export?${qs}`;
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    const qs = buildQueryString(true);
    const url = `${API}/schedules/transport-analytics/export?${qs}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, [activeOperationalMode, buildExamQueryString, buildQueryString]);

  const handleExportExamExcel = useCallback(() => {
    const qs = buildExamQueryString(true);
    const url = `${API}/exams/transport-analytics/export?${qs}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, [buildExamQueryString]);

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
    examDate,
    setExamDate,
    building,
    setBuilding,
    zoneId,
    setZoneId,
    bucketMode,
    setBucketMode,
    fleetSettings,
    isWhatIfActive: Boolean(whatIfOverride),
    updateFleetSettings,
    resetFleetSettings,
    masterConfig,
    analytics,
    examAnalytics,
    activeOperationalMode,
    switchingMode,
    handleSwitchTransportMode,
    campusOverrides,
    loading,
    refreshing,
    error,
    errorDetail,
    reload: () => fetchAll({ silent: false }),
    handleExportExcel,
    handleExportExamExcel,
    handleSelectMatrixDay,
    drilldown,
    setDrilldown,
    inspectStudentId,
    setInspectStudentId,
  };
}

export type TransportPageState = ReturnType<typeof useTransportPage>;
