"use client";

import axios from "axios";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Bus,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Route,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  ALL_DAYS,
  parseTime24hToMinute,
  SAUDI_ACADEMIC_DAYS,
  type ScheduleDayOfWeek,
} from "@/lib/schedule/time";
import type { TransportTripDirectionValue } from "@/lib/schedule/transport-config-validation";
import { getDaysWithCustomTrips } from "@/lib/schedule/transport-auto-suggest";
import type {
  TransportBusDto,
  TransportTripDto,
  TransportZoneDto,
} from "@/lib/server/transport-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { customZodResolver } from "../../schedule/_lib/utils";
import type { TransportMasterConfigResponse } from "../_lib/useTransportPage";
import { AutoSuggestDialog } from "./AutoSuggestDialog";

interface FleetManagementTabProps {
  masterConfig: TransportMasterConfigResponse;
  termId?: string | null;
  examDates?: string[];
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
}

type DayScopeKey = "DEFAULT" | ScheduleDayOfWeek;

const DAY_SHORT_KEY: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "sched_day_sun",
  MONDAY: "sched_day_mon",
  TUESDAY: "sched_day_tue",
  WEDNESDAY: "sched_day_wed",
  THURSDAY: "sched_day_thu",
  FRIDAY: "sched_day_fri",
  SATURDAY: "sched_day_sat",
};

const DAY_FULL_KEY: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "sched_day_sunday",
  MONDAY: "sched_day_monday",
  TUESDAY: "sched_day_tuesday",
  WEDNESDAY: "sched_day_wednesday",
  THURSDAY: "sched_day_thursday",
  FRIDAY: "sched_day_friday",
  SATURDAY: "sched_day_saturday",
};

// ─── Bus Form Schema (react-hook-form + customZodResolver) ──────────────────

const busFormSchema = z.object({
  name: z.string().trim().min(1, "required").max(80),
  capacity: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 120,
      "trans_err_invalid_capacities",
    ),
  plateNumber: z.string().trim().max(40),
  driverName: z.string().trim().max(120),
  driverPhone: z.string().trim().max(40),
  color: z.string().trim().max(32),
  notes: z.string().trim().max(300),
  isActive: z.boolean(),
  sortOrder: z.string().trim().max(4),
});

type BusFormValues = z.infer<typeof busFormSchema>;

const EMPTY_BUS_FORM: BusFormValues = {
  name: "",
  capacity: "45",
  plateNumber: "",
  driverName: "",
  driverPhone: "",
  color: "blue",
  notes: "",
  isActive: true,
  sortOrder: "0",
};

interface ZoneFormState {
  code: string;
  nameEn: string;
  nameAr: string;
  buildingAliases: string[];
  aliasInput: string;
  isDefaultFallback: boolean;
  sortOrder: string;
}

const EMPTY_ZONE_FORM: ZoneFormState = {
  code: "",
  nameEn: "",
  nameAr: "",
  buildingAliases: [],
  aliasInput: "",
  isDefaultFallback: false,
  sortOrder: "0",
};

interface TripAssignmentDraft {
  key: string;
  busId: string;
  zoneId: string;
  waitingPointEn: string;
  waitingPointAr: string;
}

interface TripFormState {
  direction: TransportTripDirectionValue;
  dayOfWeek: ScheduleDayOfWeek | null;
  specificDate: string;
  departureTime: string;
  labelEn: string;
  labelAr: string;
  waitingPointEn: string;
  waitingPointAr: string;
  notesEn: string;
  notesAr: string;
  isActive: boolean;
  assignments: TripAssignmentDraft[];
}

const EMPTY_TRIP_FORM: TripFormState = {
  direction: "OUTBOUND",
  dayOfWeek: null,
  specificDate: "",
  departureTime: "07:20",
  labelEn: "",
  labelAr: "",
  waitingPointEn: "",
  waitingPointAr: "",
  notesEn: "",
  notesAr: "",
  isActive: true,
  assignments: [],
};

export function FleetManagementTab({
  masterConfig,
  termId = null,
  examDates = [],
  isAdmin,
  onRefresh,
}: FleetManagementTabProps) {
  const { t, lang, dir } = useI18n();
  const { config, zones, buses, trips } = masterConfig;
  const isExamMode = config.activeMode === "EXAM";
  const tripEditMode: "REGULAR" | "EXAM" = isExamMode ? "EXAM" : "REGULAR";

  // ── 1. Operational Config State ───────────────────────────────────────────
  const [togglingField, setTogglingField] = useState<
    "board" | "returnOnly" | "checkin" | null
  >(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configDraft, setConfigDraft] = useState<{
    sourceUpdatedAt: string;
    outboundCutoffTime: string;
    earlyReleaseMinDuration: string;
    examSessionCutoffTime: string;
    noticeEn: string;
    noticeAr: string;
    examNoticeEn: string;
    examNoticeAr: string;
    breakNoticeEn: string;
    breakNoticeAr: string;
  }>({
    sourceUpdatedAt: config.updatedAt,
    outboundCutoffTime: config.outboundCutoffTime,
    earlyReleaseMinDuration: String(config.earlyReleaseMinDuration),
    examSessionCutoffTime: config.examSessionCutoffTime,
    noticeEn: config.noticeEn ?? "",
    noticeAr: config.noticeAr ?? "",
    examNoticeEn: config.examNoticeEn ?? "",
    examNoticeAr: config.examNoticeAr ?? "",
    breakNoticeEn: config.breakNoticeEn ?? "",
    breakNoticeAr: config.breakNoticeAr ?? "",
  });

  const isConfigFresh = configDraft.sourceUpdatedAt === config.updatedAt;
  const cutoffTimeVal = isConfigFresh ? configDraft.outboundCutoffTime : config.outboundCutoffTime;
  const earlyMinVal = isConfigFresh
    ? configDraft.earlyReleaseMinDuration
    : String(config.earlyReleaseMinDuration);
  const examCutoffVal = isConfigFresh
    ? configDraft.examSessionCutoffTime
    : config.examSessionCutoffTime;
  const noticeEnVal = isConfigFresh ? configDraft.noticeEn : (config.noticeEn ?? "");
  const noticeArVal = isConfigFresh ? configDraft.noticeAr : (config.noticeAr ?? "");
  const examNoticeEnVal = isConfigFresh ? configDraft.examNoticeEn : (config.examNoticeEn ?? "");
  const examNoticeArVal = isConfigFresh ? configDraft.examNoticeAr : (config.examNoticeAr ?? "");
  const breakNoticeEnVal = isConfigFresh
    ? configDraft.breakNoticeEn
    : (config.breakNoticeEn ?? "");
  const breakNoticeArVal = isConfigFresh
    ? configDraft.breakNoticeAr
    : (config.breakNoticeAr ?? "");

  const patchConfigDraft = (
    patch: Partial<{
      outboundCutoffTime: string;
      earlyReleaseMinDuration: string;
      examSessionCutoffTime: string;
      noticeEn: string;
      noticeAr: string;
      examNoticeEn: string;
      examNoticeAr: string;
      breakNoticeEn: string;
      breakNoticeAr: string;
    }>,
  ) => {
    setConfigDraft({
      sourceUpdatedAt: config.updatedAt,
      outboundCutoffTime: patch.outboundCutoffTime ?? cutoffTimeVal,
      earlyReleaseMinDuration: patch.earlyReleaseMinDuration ?? earlyMinVal,
      examSessionCutoffTime: patch.examSessionCutoffTime ?? examCutoffVal,
      noticeEn: patch.noticeEn ?? noticeEnVal,
      noticeAr: patch.noticeAr ?? noticeArVal,
      examNoticeEn: patch.examNoticeEn ?? examNoticeEnVal,
      examNoticeAr: patch.examNoticeAr ?? examNoticeArVal,
      breakNoticeEn: patch.breakNoticeEn ?? breakNoticeEnVal,
      breakNoticeAr: patch.breakNoticeAr ?? breakNoticeArVal,
    });
  };

  const handleToggleConfigFlag = async (
    field: "board" | "returnOnly" | "checkin",
    payload: Partial<{
      showBusScheduleToStudents: boolean;
      showReturnWavesOnly: boolean;
      enableBusCheckin: boolean;
    }>,
  ) => {
    if (!isAdmin) return;
    setTogglingField(field);
    try {
      await api.patch("/transport/config", payload);
      toast.success(t("trans_cfg_saved_toast"));
      await onRefresh();
    } catch (e) {
      toast.error(
        formatApiError(
          axios.isAxiosError(e)
            ? (e.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setTogglingField(null);
    }
  };

  const handleSaveOperationalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingConfig(true);
    try {
      const outboundCutoffMinute = parseTime24hToMinute(cutoffTimeVal);
      const earlyReleaseMinDuration = Math.max(30, Math.min(480, Number(earlyMinVal) || 150));
      const examSessionCutoffMinute = parseTime24hToMinute(examCutoffVal);
      await api.patch("/transport/config", {
        outboundCutoffMinute,
        earlyReleaseMinDuration,
        examSessionCutoffMinute,
        noticeEn: noticeEnVal.trim() || null,
        noticeAr: noticeArVal.trim() || null,
        examNoticeEn: examNoticeEnVal.trim() || null,
        examNoticeAr: examNoticeArVal.trim() || null,
        breakNoticeEn: breakNoticeEnVal.trim() || null,
        breakNoticeAr: breakNoticeArVal.trim() || null,
      });
      toast.success(t("trans_cfg_saved_toast"));
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingConfig(false);
    }
  };

  // ── 2. Zones CRUD State ───────────────────────────────────────────────────
  const [zoneDialogOpen, setZoneDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<TransportZoneDto | null>(null);
  const [zoneForm, setZoneForm] = useState<ZoneFormState>(EMPTY_ZONE_FORM);
  const [savingZone, setSavingZone] = useState(false);
  const [deletingZone, setDeletingZone] = useState<TransportZoneDto | null>(null);

  const openCreateZone = () => {
    setEditingZone(null);
    setZoneForm({ ...EMPTY_ZONE_FORM, sortOrder: String(zones.length + 1) });
    setZoneDialogOpen(true);
  };

  const openEditZone = (zone: TransportZoneDto) => {
    setEditingZone(zone);
    setZoneForm({
      code: zone.code,
      nameEn: zone.nameEn,
      nameAr: zone.nameAr,
      buildingAliases: [...zone.buildingAliases],
      aliasInput: "",
      isDefaultFallback: zone.isDefaultFallback,
      sortOrder: String(zone.sortOrder),
    });
    setZoneDialogOpen(true);
  };

  const commitAliasTokens = (raw: string) => {
    const tokens = raw
      .split(/[,،\n]+/)
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
    if (tokens.length === 0) return;
    setZoneForm((prev) => {
      const existingLower = new Set(prev.buildingAliases.map((a) => a.toLowerCase()));
      const next = [...prev.buildingAliases];
      for (const tok of tokens) {
        if (!existingLower.has(tok.toLowerCase())) {
          existingLower.add(tok.toLowerCase());
          next.push(tok);
        }
      }
      return { ...prev, buildingAliases: next, aliasInput: "" };
    });
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const pendingAliases = zoneForm.aliasInput
      .split(/[,،\n]+/)
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
    const mergedAliases = [...zoneForm.buildingAliases];
    const seen = new Set(mergedAliases.map((a) => a.toLowerCase()));
    for (const tok of pendingAliases) {
      if (!seen.has(tok.toLowerCase())) {
        seen.add(tok.toLowerCase());
        mergedAliases.push(tok);
      }
    }

    setSavingZone(true);
    try {
      const payload = {
        code: zoneForm.code.trim().toUpperCase(),
        nameEn: zoneForm.nameEn.trim(),
        nameAr: zoneForm.nameAr.trim(),
        buildingAliases: mergedAliases,
        isDefaultFallback: zoneForm.isDefaultFallback,
        sortOrder: Number(zoneForm.sortOrder) || 0,
      };
      if (editingZone) {
        await api.patch(`/transport/zones/${encodeURIComponent(editingZone.id)}`, payload);
      } else {
        await api.post("/transport/zones", payload);
      }
      toast.success(t("trans_zone_saved_toast"));
      setZoneDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingZone(false);
    }
  };

  const handleDeleteZone = async () => {
    if (!deletingZone) return;
    setSavingZone(true);
    try {
      await api.delete(`/transport/zones/${encodeURIComponent(deletingZone.id)}`);
      toast.success(t("trans_zone_deleted_toast"));
      setDeletingZone(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingZone(false);
    }
  };

  // ── 3. Buses CRUD State (react-hook-form + Zod) ───────────────────────────
  const [busDialogOpen, setBusDialogOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<TransportBusDto | null>(null);
  const [savingBus, setSavingBus] = useState(false);
  const [deletingBus, setDeletingBus] = useState<TransportBusDto | null>(null);

  const busHookForm = useForm<BusFormValues>({
    resolver: customZodResolver(busFormSchema),
    defaultValues: EMPTY_BUS_FORM,
  });
  const watchedBusActive = useWatch({ control: busHookForm.control, name: "isActive" });

  const openCreateBus = () => {
    setEditingBus(null);
    busHookForm.reset({ ...EMPTY_BUS_FORM, sortOrder: String(buses.length + 1) });
    setBusDialogOpen(true);
  };

  const openEditBus = (bus: TransportBusDto) => {
    setEditingBus(bus);
    busHookForm.reset({
      name: bus.name,
      capacity: String(bus.capacity),
      plateNumber: bus.plateNumber ?? "",
      driverName: bus.driverName ?? "",
      driverPhone: bus.driverPhone ?? "",
      color: bus.color ?? "blue",
      notes: bus.notes ?? "",
      isActive: bus.isActive,
      sortOrder: String(bus.sortOrder),
    });
    setBusDialogOpen(true);
  };

  const handleSaveBus = busHookForm.handleSubmit(async (values) => {
    if (!isAdmin) return;
    setSavingBus(true);
    try {
      const payload = {
        name: values.name.trim(),
        capacity: Number(values.capacity),
        plateNumber: values.plateNumber.trim() || null,
        driverName: values.driverName.trim() || null,
        driverPhone: values.driverPhone.trim() || null,
        color: values.color.trim() || null,
        notes: values.notes.trim() || null,
        isActive: values.isActive,
        sortOrder: Number(values.sortOrder) || 0,
      };
      if (editingBus) {
        await api.patch(`/transport/buses/${encodeURIComponent(editingBus.id)}`, payload);
      } else {
        await api.post("/transport/buses", payload);
      }
      toast.success(t("trans_bus_saved_toast"));
      setBusDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingBus(false);
    }
  });

  const handleDeleteBus = async () => {
    if (!deletingBus) return;
    setSavingBus(true);
    try {
      await api.delete(`/transport/buses/${encodeURIComponent(deletingBus.id)}`);
      toast.success(t("trans_bus_deleted_toast"));
      setDeletingBus(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingBus(false);
    }
  };

  // ── 4. Trips & Assignments CRUD State + Day/Exam Date Scope + Auto-Suggest ─
  const [selectedDayScope, setSelectedDayScope] = useState<DayScopeKey>("DEFAULT");
  const [selectedExamDateScope, setSelectedExamDateScope] = useState<string>("DEFAULT");
  const [autoSuggestOpen, setAutoSuggestOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<{
    direction: TransportTripDirectionValue;
    dayOfWeek?: ScheduleDayOfWeek;
    specificDate?: string;
  } | null>(null);
  const [resettingDay, setResettingDay] = useState(false);

  const [tripDialogOpen, setTripDialogOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TransportTripDto | null>(null);
  const [tripForm, setTripForm] = useState<TripFormState>(EMPTY_TRIP_FORM);
  const [savingTrip, setSavingTrip] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState<TransportTripDto | null>(null);

  const openCreateTrip = (direction: TransportTripDirectionValue = "OUTBOUND") => {
    setEditingTrip(null);
    setTripForm({
      ...EMPTY_TRIP_FORM,
      direction,
      dayOfWeek: !isExamMode && selectedDayScope !== "DEFAULT" ? selectedDayScope : null,
      specificDate: isExamMode && selectedExamDateScope !== "DEFAULT" ? selectedExamDateScope : "",
      departureTime: isExamMode
        ? direction === "OUTBOUND"
          ? "08:00"
          : "11:00"
        : direction === "OUTBOUND"
          ? "07:20"
          : "12:00",
    });
    setTripDialogOpen(true);
  };

  const openEditTrip = (trip: TransportTripDto) => {
    setEditingTrip(trip);
    setTripForm({
      direction: trip.direction,
      dayOfWeek: trip.dayOfWeek ?? null,
      specificDate: trip.specificDate ?? "",
      departureTime: trip.departureTime,
      labelEn: trip.labelEn ?? "",
      labelAr: trip.labelAr ?? "",
      waitingPointEn: trip.waitingPointEn ?? "",
      waitingPointAr: trip.waitingPointAr ?? "",
      notesEn: trip.notesEn ?? "",
      notesAr: trip.notesAr ?? "",
      isActive: trip.isActive,
      assignments: trip.assignments.map((a) => ({
        key: a.id,
        busId: a.busId,
        zoneId: a.zoneId ?? "",
        waitingPointEn: a.waitingPointEn ?? "",
        waitingPointAr: a.waitingPointAr ?? "",
      })),
    });
    setTripDialogOpen(true);
  };

  const addAssignmentRow = () => {
    const usedIds = new Set(tripForm.assignments.map((a) => a.busId));
    const availableBus = buses.find((b) => !usedIds.has(b.id)) ?? buses[0];
    if (!availableBus) return;
    setTripForm((prev) => ({
      ...prev,
      assignments: [
        ...prev.assignments,
        {
          key: `draft-${Date.now()}-${prev.assignments.length}`,
          busId: availableBus.id,
          zoneId: "",
          waitingPointEn: "",
          waitingPointAr: "",
        },
      ],
    }));
  };

  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingTrip(true);
    try {
      const departureMinute = parseTime24hToMinute(tripForm.departureTime);
      const payload = {
        mode: tripEditMode,
        direction: tripForm.direction,
        dayOfWeek: isExamMode ? null : tripForm.dayOfWeek,
        specificDate: isExamMode ? (tripForm.specificDate.trim() || null) : null,
        departureMinute,
        labelEn: tripForm.labelEn.trim() || null,
        labelAr: tripForm.labelAr.trim() || null,
        waitingPointEn: tripForm.waitingPointEn.trim() || null,
        waitingPointAr: tripForm.waitingPointAr.trim() || null,
        notesEn: tripForm.notesEn.trim() || null,
        notesAr: tripForm.notesAr.trim() || null,
        isActive: tripForm.isActive,
        assignments: tripForm.assignments
          .filter((a) => Boolean(a.busId))
          .map((a) => ({
            busId: a.busId,
            zoneId: a.zoneId || null,
            waitingPointEn: a.waitingPointEn.trim() || null,
            waitingPointAr: a.waitingPointAr.trim() || null,
          })),
      };
      if (editingTrip) {
        await api.patch(`/transport/trips/${encodeURIComponent(editingTrip.id)}`, payload);
      } else {
        await api.post("/transport/trips", payload);
      }
      toast.success(t("trans_trip_saved_toast"));
      setTripDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingTrip(false);
    }
  };

  const handleDeleteTrip = async () => {
    if (!deletingTrip) return;
    setSavingTrip(true);
    try {
      await api.delete(`/transport/trips/${encodeURIComponent(deletingTrip.id)}`);
      toast.success(t("trans_trip_deleted_toast"));
      setDeletingTrip(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSavingTrip(false);
    }
  };

  const handleResetDayOverride = async () => {
    if (!resetTarget) return;
    setResettingDay(true);
    try {
      const params = new URLSearchParams({
        mode: tripEditMode,
        direction: resetTarget.direction,
      });
      if (isExamMode && resetTarget.specificDate) {
        params.set("specificDate", resetTarget.specificDate);
      } else if (resetTarget.dayOfWeek) {
        params.set("dayOfWeek", resetTarget.dayOfWeek);
      }
      await api.delete(`/transport/trips/apply-day-schedule?${params.toString()}`);
      toast.success(t("trans_day_override_reset_toast"));
      setResetTarget(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setResettingDay(false);
    }
  };

  const activeModeTrips = trips.filter((tr) => tr.mode === tripEditMode);
  const customDaysSet = new Set(getDaysWithCustomTrips(activeModeTrips));
  const customExamDatesSet = new Set(
    activeModeTrips.map((tr) => tr.specificDate).filter((d): d is string => Boolean(d)),
  );
  const examDateScopeChoices = Array.from(new Set([...examDates, ...customExamDatesSet])).sort();

  const getScopedGroup = (direction: TransportTripDirectionValue) => {
    const dirTrips = activeModeTrips.filter((tr) => tr.direction === direction);

    if (isExamMode) {
      const defaultTrips = dirTrips
        .filter((tr) => !tr.specificDate)
        .sort((a, b) => a.departureMinute - b.departureMinute);

      if (selectedExamDateScope === "DEFAULT") {
        return {
          list: defaultTrips,
          isCustomOverride: false,
          isInheritedDefault: false,
        };
      }

      const dateSpecific = dirTrips
        .filter((tr) => tr.specificDate === selectedExamDateScope)
        .sort((a, b) => a.departureMinute - b.departureMinute);

      if (dateSpecific.length > 0) {
        return {
          list: dateSpecific,
          isCustomOverride: true,
          isInheritedDefault: false,
        };
      }

      return {
        list: defaultTrips,
        isCustomOverride: false,
        isInheritedDefault: true,
      };
    }

    const defaultTrips = dirTrips
      .filter((tr) => !tr.dayOfWeek)
      .sort((a, b) => a.departureMinute - b.departureMinute);

    if (selectedDayScope === "DEFAULT") {
      return {
        list: defaultTrips,
        isCustomOverride: false,
        isInheritedDefault: false,
      };
    }

    const daySpecific = dirTrips
      .filter((tr) => tr.dayOfWeek === selectedDayScope)
      .sort((a, b) => a.departureMinute - b.departureMinute);

    if (daySpecific.length > 0) {
      return {
        list: daySpecific,
        isCustomOverride: true,
        isInheritedDefault: false,
      };
    }

    return {
      list: defaultTrips,
      isCustomOverride: false,
      isInheritedDefault: true,
    };
  };

  const isCustomScopeSelected = isExamMode
    ? selectedExamDateScope !== "DEFAULT"
    : selectedDayScope !== "DEFAULT";
  const currentScopeShortLabel = isExamMode
    ? selectedExamDateScope
    : selectedDayScope === "DEFAULT"
      ? ""
      : t(DAY_SHORT_KEY[selectedDayScope]);
  const currentScopeFullLabel = isExamMode
    ? selectedExamDateScope
    : selectedDayScope === "DEFAULT"
      ? ""
      : t(DAY_FULL_KEY[selectedDayScope]);

  const outboundGroup = getScopedGroup("OUTBOUND");
  const returnGroup = getScopedGroup("RETURN");

  return (
    <div className="space-y-5" data-testid="fleet-management-tab">
      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600">
          <Eye className="h-4 w-4 text-slate-400 shrink-0" />
          <span>{t("trans_fleet_read_only_badge")}</span>
        </div>
      )}

      {/* 1. Student Board Visibility & Operational Settings */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_cfg_section_title")}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_cfg_section_desc")}</p>
          </div>
          <StatusBadge
            tone={config.showBusScheduleToStudents ? "success" : "neutral"}
            label={
              config.showBusScheduleToStudents
                ? t("trans_cfg_visible_badge")
                : t("trans_cfg_hidden_badge")
            }
            dot
            data-testid="student-board-visibility-badge"
          />
        </div>

        {/* 3 Clean Student Board & Check-in Toggles */}
        <div className="space-y-2.5">
          {/* Toggle 1: Show Bus Schedule on Student Dashboard */}
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-primary shadow-control">
                  {config.showBusScheduleToStudents ? (
                    <Eye className="h-5 w-5" />
                  ) : (
                    <EyeOff className="h-5 w-5 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <Label
                    htmlFor="cfg-show-student-board"
                    className="text-sm font-bold text-slate-900 cursor-pointer"
                  >
                    {t("trans_cfg_show_board_label")}
                  </Label>
                  <p className="mt-0.5 text-xs text-slate-600">{t("trans_cfg_show_board_desc")}</p>
                </div>
              </div>

              <Switch
                id="cfg-show-student-board"
                checked={config.showBusScheduleToStudents}
                disabled={!isAdmin || togglingField !== null}
                onCheckedChange={(checked) =>
                  void handleToggleConfigFlag("board", { showBusScheduleToStudents: checked })
                }
                data-testid="toggle-student-bus-board-switch"
              />
            </div>

            {/* Toggle 2: Show Return Waves Only (sub-option when Schedule is visible) */}
            <div
              className={cn(
                "flex flex-col gap-2.5 border-t border-blue-200/60 pt-3 sm:flex-row sm:items-center sm:justify-between sm:ps-[52px]",
                !config.showBusScheduleToStudents && "opacity-55",
              )}
            >
              <div className="min-w-0">
                <Label
                  htmlFor="cfg-return-waves-only"
                  className="text-xs font-semibold text-slate-900 cursor-pointer"
                >
                  {t("trans_cfg_return_only_label")}
                </Label>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {t("trans_cfg_return_only_desc")}
                </p>
              </div>

              <Switch
                id="cfg-return-waves-only"
                checked={config.showReturnWavesOnly}
                disabled={
                  !isAdmin || !config.showBusScheduleToStudents || togglingField !== null
                }
                onCheckedChange={(checked) =>
                  void handleToggleConfigFlag("returnOnly", { showReturnWavesOnly: checked })
                }
                data-testid="toggle-return-waves-only-switch"
              />
            </div>
          </div>

          {/* Toggle 3: Enable 1-Tap Bus Check-in (Independent of Bus Schedule visibility) */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-emerald-600 shadow-control">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <Label
                  htmlFor="cfg-enable-checkin"
                  className="text-sm font-bold text-slate-900 cursor-pointer"
                >
                  {t("trans_cfg_enable_checkin_label")}
                </Label>
                <p className="mt-0.5 text-xs text-slate-600">
                  {t("trans_cfg_enable_checkin_desc")}
                </p>
              </div>
            </div>

            <Switch
              id="cfg-enable-checkin"
              checked={config.enableBusCheckin}
              disabled={!isAdmin || togglingField !== null}
              onCheckedChange={(checked) =>
                void handleToggleConfigFlag("checkin", { enableBusCheckin: checked })
              }
              data-testid="toggle-bus-checkin-switch"
            />
          </div>
        </div>

        <form onSubmit={handleSaveOperationalConfig} className="space-y-3.5 pt-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-cutoff-time" className="text-xs">
                {t("trans_cfg_cutoff_label")}
              </Label>
              <Input
                id="cfg-cutoff-time"
                type="time"
                dir="ltr"
                value={cutoffTimeVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ outboundCutoffTime: e.target.value })}
                className="h-9 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-500">{t("trans_cfg_cutoff_hint")}</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cfg-early-min" className="text-xs">
                {t("trans_cfg_early_min_label")}
              </Label>
              <Input
                id="cfg-early-min"
                type="number"
                min={30}
                max={480}
                dir="ltr"
                value={earlyMinVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ earlyReleaseMinDuration: e.target.value })}
                className="h-9 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-500">{t("trans_cfg_early_min_hint")}</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cfg-exam-cutoff-time" className="text-xs">
                {t("trans_cfg_exam_cutoff_label")}
              </Label>
              <Input
                id="cfg-exam-cutoff-time"
                type="time"
                dir="ltr"
                value={examCutoffVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ examSessionCutoffTime: e.target.value })}
                className="h-9 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-500">{t("trans_cfg_exam_cutoff_hint")}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-notice-en" className="text-xs">
                {t("trans_cfg_notice_en_label")}
              </Label>
              <Input
                id="cfg-notice-en"
                dir="ltr"
                value={noticeEnVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ noticeEn: e.target.value })}
                maxLength={500}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cfg-notice-ar" className="text-xs">
                {t("trans_cfg_notice_ar_label")}
              </Label>
              <Input
                id="cfg-notice-ar"
                dir="rtl"
                value={noticeArVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ noticeAr: e.target.value })}
                maxLength={500}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-exam-notice-en" className="text-xs">
                {t("trans_cfg_exam_notice_en_label")}
              </Label>
              <Input
                id="cfg-exam-notice-en"
                dir="ltr"
                value={examNoticeEnVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ examNoticeEn: e.target.value })}
                maxLength={500}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cfg-exam-notice-ar" className="text-xs">
                {t("trans_cfg_exam_notice_ar_label")}
              </Label>
              <Input
                id="cfg-exam-notice-ar"
                dir="rtl"
                value={examNoticeArVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ examNoticeAr: e.target.value })}
                maxLength={500}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-break-notice-en" className="text-xs">
                {t("trans_cfg_break_notice_en_label")}
              </Label>
              <Input
                id="cfg-break-notice-en"
                dir="ltr"
                value={breakNoticeEnVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ breakNoticeEn: e.target.value })}
                placeholder={t("trans_cfg_break_notice_placeholder_en")}
                maxLength={500}
                className="h-9 text-xs"
                data-testid="cfg-break-notice-en-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cfg-break-notice-ar" className="text-xs">
                {t("trans_cfg_break_notice_ar_label")}
              </Label>
              <Input
                id="cfg-break-notice-ar"
                dir="rtl"
                value={breakNoticeArVal}
                disabled={!isAdmin}
                onChange={(e) => patchConfigDraft({ breakNoticeAr: e.target.value })}
                placeholder={t("trans_cfg_break_notice_placeholder_ar")}
                maxLength={500}
                className="h-9 text-xs"
                data-testid="cfg-break-notice-ar-input"
              />
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                variant="pillPrimary"
                disabled={savingConfig}
                className="gap-1.5"
                data-testid="save-transport-config-btn"
              >
                {savingConfig ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{t("save")}</span>
              </Button>
            </div>
          )}
        </form>
      </section>

      {/* 2. Pickup Zones & Building Aliases */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_zones_section_title")} ({zones.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_zones_section_desc")}</p>
          </div>
          {isAdmin && (
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={openCreateZone}
              className="gap-1.5"
              data-testid="add-zone-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("trans_zone_add_btn")}</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {zones.map((zone) => (
            <div
              key={zone.id}
              className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-2.5"
              data-testid={`zone-card-${zone.code}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{lang === "ar" ? zone.nameAr : zone.nameEn}</span>
                    </span>
                    {zone.isDefaultFallback && (
                      <StatusBadge
                        tone="info"
                        label={t("trans_zone_fallback_badge")}
                        className="text-[10px] py-0 px-1.5"
                      />
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {lang === "ar" ? zone.nameEn : zone.nameAr} ·{" "}
                    <span dir="ltr" className="font-mono text-[11px]">
                      {zone.code}
                    </span>
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditZone(zone)}
                      aria-label={t("edit")}
                      className="h-8 w-8 text-slate-500 hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {!zone.isDefaultFallback && zones.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingZone(zone)}
                        aria-label={t("delete")}
                        className="h-8 w-8 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {zone.buildingAliases.length > 0 ? (
                  zone.buildingAliases.map((alias) => (
                    <span
                      key={alias}
                      className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200"
                    >
                      {alias}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-slate-400 italic">
                    {zone.isDefaultFallback
                      ? t("trans_zone_fallback_label")
                      : "—"}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Bus Fleet Master */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_buses_section_title")} ({buses.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_buses_section_desc")}</p>
          </div>
          {isAdmin && (
            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              onClick={openCreateBus}
              className="gap-1.5"
              data-testid="add-bus-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("trans_bus_add_btn")}</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {buses.map((bus) => (
            <div
              key={bus.id}
              className="rounded-2xl border border-border-subtle bg-slate-50/50 p-4 space-y-2"
              data-testid={`bus-card-${bus.id}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
                    <Bus className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{bus.name}</p>
                    <p className="text-xs font-semibold text-primary tabular-nums">
                      {bus.capacity} {t("trans_seats_unit")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <StatusBadge
                    tone={bus.isActive ? "success" : "neutral"}
                    label={bus.isActive ? t("active") : t("inactive")}
                    className="text-[10px] py-0 px-1.5"
                  />
                  {isAdmin && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditBus(bus)}
                        aria-label={t("edit")}
                        className="h-8 w-8 text-slate-500 hover:text-slate-900"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingBus(bus)}
                        aria-label={t("delete")}
                        className="h-8 w-8 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {(bus.plateNumber || bus.driverName || bus.driverPhone || bus.notes) && (
                <div className="space-y-1 border-t border-slate-200/70 pt-2 text-xs text-slate-600">
                  {bus.plateNumber && (
                    <p className="font-mono text-[11px] text-slate-700" dir="ltr">
                      {bus.plateNumber}
                    </p>
                  )}
                  {(bus.driverName || bus.driverPhone) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                      {bus.driverName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3 text-slate-400" />
                          <span>{bus.driverName}</span>
                        </span>
                      )}
                      {bus.driverPhone && (
                        <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{bus.driverPhone}</span>
                        </span>
                      )}
                    </div>
                  )}
                  {bus.notes && <p className="text-[11px] text-slate-500">{bus.notes}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. Bus Trips & Route Assignments */}
      <section className="rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_trips_section_title")} ({activeModeTrips.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_trips_section_desc")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={isAdmin ? "pillPrimary" : "pillSecondary"}
              onClick={() => setAutoSuggestOpen(true)}
              className="gap-1.5"
              data-testid="open-auto-suggest-btn"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t("trans_as_open_btn")}</span>
            </Button>
            {isAdmin && (
              <Button
                type="button"
                size="sm"
                variant="pillSecondary"
                onClick={() => openCreateTrip("RETURN")}
                className="gap-1.5"
                data-testid="add-trip-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("trans_trip_add_btn")}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Day / Exam Date Scope Selector */}
        {isExamMode ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100/90 p-1.5">
            <button
              type="button"
              onClick={() => setSelectedExamDateScope("DEFAULT")}
              className={cn(
                "h-8 rounded-full px-3 text-xs transition-all whitespace-nowrap",
                selectedExamDateScope === "DEFAULT"
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "font-medium text-slate-600 hover:text-slate-900",
              )}
              data-testid="trip-scope-exam-default"
            >
              {t("exam_trip_scope_default")}
            </button>
            {examDateScopeChoices.slice(0, 12).map((d) => {
              const active = selectedExamDateScope === d;
              const hasCustom = customExamDatesSet.has(d);
              return (
                <button
                  key={d}
                  type="button"
                  dir="ltr"
                  onClick={() => setSelectedExamDateScope(d)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs tabular-nums transition-all whitespace-nowrap",
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "font-medium text-slate-600 hover:text-slate-900",
                  )}
                  data-testid={`trip-scope-exam-${d}`}
                >
                  <span>{d.slice(5)}</span>
                  {hasCustom && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                      title={t("exam_date_custom_route_hint")}
                    />
                  )}
                </button>
              );
            })}
            <Input
              type="date"
              dir="ltr"
              value={selectedExamDateScope === "DEFAULT" ? "" : selectedExamDateScope}
              onChange={(e) => setSelectedExamDateScope(e.target.value || "DEFAULT")}
              className="h-8 w-[140px] rounded-full bg-white text-xs tabular-nums"
              aria-label={t("exam_date_label")}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100/90 p-1.5">
            <button
              type="button"
              onClick={() => setSelectedDayScope("DEFAULT")}
              className={cn(
                "h-8 rounded-full px-3 text-xs transition-all whitespace-nowrap",
                selectedDayScope === "DEFAULT"
                  ? "bg-white font-semibold text-slate-900 shadow-xs"
                  : "font-medium text-slate-600 hover:text-slate-900",
              )}
              data-testid="trip-scope-default"
            >
              {t("trans_day_scope_default")}
            </button>
            {SAUDI_ACADEMIC_DAYS.map((day) => {
              const active = selectedDayScope === day;
              const hasCustom = customDaysSet.has(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDayScope(day)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs transition-all whitespace-nowrap",
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "font-medium text-slate-600 hover:text-slate-900",
                  )}
                  data-testid={`trip-scope-${day.toLowerCase()}`}
                >
                  <span>{t(DAY_SHORT_KEY[day])}</span>
                  {hasCustom && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                      title={t("trans_day_scope_has_custom_hint")}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[
            {
              direction: "OUTBOUND" as const,
              title: t("trans_trips_outbound_group"),
              group: outboundGroup,
            },
            {
              direction: "RETURN" as const,
              title: t("trans_trips_return_group"),
              group: returnGroup,
            },
          ].map(({ direction, title, group }) => (
            <div key={direction} className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {title}
                  </h3>
                  {isCustomScopeSelected && (
                    <StatusBadge
                      tone={group.isCustomOverride ? "info" : "neutral"}
                      label={
                        group.isCustomOverride
                          ? t("trans_day_scope_custom_badge").replace(
                              "{day}",
                              currentScopeShortLabel,
                            )
                          : t("trans_day_scope_using_default_badge")
                      }
                      className="text-[10px] py-0 px-1.5"
                    />
                  )}
                </div>

                {isAdmin && isCustomScopeSelected && group.isCustomOverride && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setResetTarget(
                        isExamMode
                          ? { direction, specificDate: selectedExamDateScope }
                          : { direction, dayOfWeek: selectedDayScope as ScheduleDayOfWeek },
                      )
                    }
                    className="h-7 gap-1 px-2 text-[11px] text-slate-600 hover:text-rose-600"
                    data-testid={`reset-day-override-${direction.toLowerCase()}`}
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{t("trans_day_scope_reset_btn")}</span>
                  </Button>
                )}
              </div>

              {group.isInheritedDefault && isCustomScopeSelected && (
                <p className="text-[11px] text-slate-500">
                  {t("trans_day_scope_inherited_hint").replace("{day}", currentScopeFullLabel)}
                </p>
              )}

              {group.list.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
                  {t("trans_trips_empty")}
                </div>
              ) : (
                group.list.map((trip) => {
                  const label = lang === "ar" ? trip.labelAr || trip.labelEn : trip.labelEn || trip.labelAr;
                  const waitPt =
                    lang === "ar"
                      ? trip.waitingPointAr || trip.waitingPointEn
                      : trip.waitingPointEn || trip.waitingPointAr;
                  return (
                    <div
                      key={trip.id}
                      className={cn(
                        "rounded-2xl border p-3.5 space-y-2",
                        group.isInheritedDefault
                          ? "border-dashed border-slate-200 bg-slate-50/35"
                          : "border-border-subtle bg-slate-50/50",
                      )}
                      data-testid={`trip-card-${trip.id}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-900 border border-slate-200 tabular-nums"
                          >
                            <Clock className="h-3 w-3 text-primary" />
                            {trip.departureTime}
                          </span>
                          {label && (
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {label}
                            </span>
                          )}
                          {!trip.isActive && (
                            <StatusBadge
                              tone="neutral"
                              label={t("inactive")}
                              className="text-[10px] py-0 px-1.5"
                            />
                          )}
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditTrip(trip)}
                              aria-label={t("edit")}
                              className="h-8 w-8 text-slate-500 hover:text-slate-900"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingTrip(trip)}
                              aria-label={t("delete")}
                              className="h-8 w-8 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {waitPt && (
                        <p className="text-[11px] text-slate-500">
                          {t("board_waiting_point")}: {waitPt}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {trip.assignments.length === 0 ? (
                          <span className="text-[11px] text-slate-400">
                            {t("trans_no_assigned_buses")}
                          </span>
                        ) : (
                          trip.assignments.map((a) => {
                            const zoneLabel = a.zone
                              ? lang === "ar"
                                ? a.zone.nameAr
                                : a.zone.nameEn
                              : t("trans_all_zones_combined");
                            return (
                              <span
                                key={a.id}
                                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-800 border border-slate-200 tabular-nums"
                              >
                                <Route className="h-3 w-3 text-primary shrink-0" />
                                <strong className="font-semibold">{a.bus.name}</strong>
                                <span className="text-slate-500">({a.bus.capacity})</span>
                                <span className="text-slate-400">·</span>
                                <span className="truncate max-w-[160px]">{zoneLabel}</span>
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ─── Dialog: Create / Edit Zone ──────────────────────────────────────── */}
      <Dialog open={zoneDialogOpen} onOpenChange={(next) => !savingZone && setZoneDialogOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>
              {editingZone ? t("trans_zone_edit_title") : t("trans_zone_create_title")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveZone} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="zone-code" className="text-xs">
                  {t("trans_zone_code_label")} *
                </Label>
                <Input
                  id="zone-code"
                  dir="ltr"
                  value={zoneForm.code}
                  onChange={(e) => setZoneForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="SHARIAH_ADAB"
                  required
                />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="zone-sort" className="text-xs">
                  {t("trans_zone_sort_label")}
                </Label>
                <Input
                  id="zone-sort"
                  type="number"
                  dir="ltr"
                  min={0}
                  max={999}
                  value={zoneForm.sortOrder}
                  onChange={(e) => setZoneForm((p) => ({ ...p, sortOrder: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="zone-name-en" className="text-xs">
                {t("trans_zone_name_en_label")} *
              </Label>
              <Input
                id="zone-name-en"
                dir="ltr"
                value={zoneForm.nameEn}
                onChange={(e) => setZoneForm((p) => ({ ...p, nameEn: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="zone-name-ar" className="text-xs">
                {t("trans_zone_name_ar_label")} *
              </Label>
              <Input
                id="zone-name-ar"
                dir="rtl"
                value={zoneForm.nameAr}
                onChange={(e) => setZoneForm((p) => ({ ...p, nameAr: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="zone-aliases" className="text-xs">
                {t("trans_zone_aliases_label")}
              </Label>
              <Input
                id="zone-aliases"
                value={zoneForm.aliasInput}
                onChange={(e) => setZoneForm((p) => ({ ...p, aliasInput: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    commitAliasTokens(zoneForm.aliasInput);
                  }
                }}
                onBlur={() => commitAliasTokens(zoneForm.aliasInput)}
                placeholder={t("trans_zone_aliases_placeholder")}
              />
              <p className="text-[11px] text-slate-500">{t("trans_zone_aliases_hint")}</p>
              {zoneForm.buildingAliases.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {zoneForm.buildingAliases.map((alias) => (
                    <span
                      key={alias}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-900 border border-blue-200"
                    >
                      <span>{alias}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoneForm((p) => ({
                            ...p,
                            buildingAliases: p.buildingAliases.filter((a) => a !== alias),
                          }))
                        }
                        className="text-blue-700 hover:text-rose-600"
                        aria-label={t("delete")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
              <Label htmlFor="zone-fallback" className="text-xs font-medium text-slate-800 cursor-pointer">
                {t("trans_zone_fallback_label")}
              </Label>
              <Switch
                id="zone-fallback"
                checked={zoneForm.isDefaultFallback}
                onCheckedChange={(checked) =>
                  setZoneForm((p) => ({ ...p, isDefaultFallback: checked }))
                }
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={savingZone}
                onClick={() => setZoneDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" variant="pillPrimary" disabled={savingZone} className="gap-1.5">
                {savingZone && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Dialog: Create / Edit Bus (react-hook-form + Zod) ──────────────── */}
      <Dialog open={busDialogOpen} onOpenChange={(next) => !savingBus && setBusDialogOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>
              {editingBus ? t("trans_bus_edit_title") : t("trans_bus_create_title")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBus} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-name" className="text-xs">
                  {t("trans_bus_name_label")} *
                </Label>
                <Input id="bus-name" placeholder="Bus 1" {...busHookForm.register("name")} />
                {busHookForm.formState.errors.name?.message && (
                  <p className="text-xs text-rose-600">
                    {t(busHookForm.formState.errors.name.message)}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-capacity" className="text-xs">
                  {t("trans_bus_capacity_label")} *
                </Label>
                <Input
                  id="bus-capacity"
                  type="number"
                  dir="ltr"
                  min={1}
                  max={120}
                  {...busHookForm.register("capacity")}
                />
                {busHookForm.formState.errors.capacity?.message && (
                  <p className="text-xs text-rose-600">
                    {t(busHookForm.formState.errors.capacity.message)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-plate" className="text-xs">
                  {t("trans_bus_plate_label")}
                </Label>
                <Input id="bus-plate" dir="ltr" {...busHookForm.register("plateNumber")} />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-driver" className="text-xs">
                  {t("trans_bus_driver_label")}
                </Label>
                <Input id="bus-driver" {...busHookForm.register("driverName")} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-phone" className="text-xs">
                  {t("trans_bus_phone_label")}
                </Label>
                <Input id="bus-phone" dir="ltr" {...busHookForm.register("driverPhone")} />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="bus-sort" className="text-xs">
                  {t("trans_zone_sort_label")}
                </Label>
                <Input
                  id="bus-sort"
                  type="number"
                  dir="ltr"
                  min={0}
                  max={999}
                  {...busHookForm.register("sortOrder")}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-start">
              <Label htmlFor="bus-notes" className="text-xs">
                {t("trans_bus_notes_label")}
              </Label>
              <Textarea id="bus-notes" rows={2} {...busHookForm.register("notes")} />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
              <Label htmlFor="bus-active" className="text-xs font-medium text-slate-800 cursor-pointer">
                {t("trans_bus_active_label")}
              </Label>
              <Switch
                id="bus-active"
                checked={watchedBusActive}
                onCheckedChange={(checked) => busHookForm.setValue("isActive", checked)}
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={savingBus}
                onClick={() => setBusDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" variant="pillPrimary" disabled={savingBus} className="gap-1.5">
                {savingBus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Dialog: Create / Edit Trip & Assignments ───────────────────────── */}
      <Dialog open={tripDialogOpen} onOpenChange={(next) => !savingTrip && setTripDialogOpen(next)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogHeader className="text-start">
            <DialogTitle>
              {editingTrip ? t("trans_trip_edit_title") : t("trans_trip_create_title")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTrip} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 text-start">
                <Label className="text-xs">{t("trans_trip_direction_label")}</Label>
                <Select
                  dir={dir}
                  value={tripForm.direction}
                  onValueChange={(v) =>
                    setTripForm((p) => ({ ...p, direction: v as TransportTripDirectionValue }))
                  }
                >
                  <SelectTrigger className="rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OUTBOUND">{t("trans_trip_dir_outbound")}</SelectItem>
                    <SelectItem value="RETURN">{t("trans_trip_dir_return")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 text-start">
                <Label className="text-xs">
                  {isExamMode ? t("exam_trip_date_scope_label") : t("trans_trip_day_scope_label")}
                </Label>
                {isExamMode ? (
                  <Input
                    type="date"
                    dir="ltr"
                    value={tripForm.specificDate}
                    onChange={(e) => setTripForm((p) => ({ ...p, specificDate: e.target.value }))}
                    className="h-9 text-xs tabular-nums"
                  />
                ) : (
                  <Select
                    dir={dir}
                    value={tripForm.dayOfWeek ?? "__DEFAULT__"}
                    onValueChange={(v) =>
                      setTripForm((p) => ({
                        ...p,
                        dayOfWeek: v === "__DEFAULT__" ? null : (v as ScheduleDayOfWeek),
                      }))
                    }
                  >
                    <SelectTrigger className="rounded-lg text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__DEFAULT__">{t("trans_day_scope_default")}</SelectItem>
                      {ALL_DAYS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {t(DAY_FULL_KEY[d])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="trip-time" className="text-xs">
                  {t("trans_trip_time_label")} *
                </Label>
                <Input
                  id="trip-time"
                  type="time"
                  dir="ltr"
                  value={tripForm.departureTime}
                  onChange={(e) => setTripForm((p) => ({ ...p, departureTime: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="trip-label-en" className="text-xs">
                  {t("trans_trip_label_en")}
                </Label>
                <Input
                  id="trip-label-en"
                  dir="ltr"
                  value={tripForm.labelEn}
                  onChange={(e) => setTripForm((p) => ({ ...p, labelEn: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="trip-label-ar" className="text-xs">
                  {t("trans_trip_label_ar")}
                </Label>
                <Input
                  id="trip-label-ar"
                  dir="rtl"
                  value={tripForm.labelAr}
                  onChange={(e) => setTripForm((p) => ({ ...p, labelAr: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-start">
                <Label htmlFor="trip-wait-en" className="text-xs">
                  {t("trans_trip_waiting_en")}
                </Label>
                <Input
                  id="trip-wait-en"
                  dir="ltr"
                  value={tripForm.waitingPointEn}
                  onChange={(e) => setTripForm((p) => ({ ...p, waitingPointEn: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 text-start">
                <Label htmlFor="trip-wait-ar" className="text-xs">
                  {t("trans_trip_waiting_ar")}
                </Label>
                <Input
                  id="trip-wait-ar"
                  dir="rtl"
                  value={tripForm.waitingPointAr}
                  onChange={(e) => setTripForm((p) => ({ ...p, waitingPointAr: e.target.value }))}
                />
              </div>
            </div>

            {/* Dynamic Assigned Buses */}
            <div className="space-y-2.5 border-t border-slate-200 pt-3 text-start">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-bold text-slate-800">
                  {t("trans_trip_assignments_label")} ({tripForm.assignments.length})
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="pillSecondary"
                  onClick={addAssignmentRow}
                  disabled={buses.length === 0 || tripForm.assignments.length >= buses.length}
                  className="h-8 gap-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("trans_trip_add_bus_btn")}</span>
                </Button>
              </div>

              {tripForm.assignments.map((row, idx) => (
                <div
                  key={row.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
                    <div className="sm:col-span-5">
                      <Select
                        dir={dir}
                        value={row.busId}
                        onValueChange={(v) =>
                          setTripForm((p) => ({
                            ...p,
                            assignments: p.assignments.map((a, i) =>
                              i === idx ? { ...a, busId: v } : a,
                            ),
                          }))
                        }
                      >
                        <SelectTrigger className="h-8 rounded-lg bg-white text-xs">
                          <SelectValue placeholder={t("trans_trip_select_bus")} />
                        </SelectTrigger>
                        <SelectContent>
                          {buses.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.name} ({b.capacity})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="sm:col-span-6">
                      <Select
                        dir={dir}
                        value={row.zoneId || "__all__"}
                        onValueChange={(v) =>
                          setTripForm((p) => ({
                            ...p,
                            assignments: p.assignments.map((a, i) =>
                              i === idx ? { ...a, zoneId: v === "__all__" ? "" : v } : a,
                            ),
                          }))
                        }
                      >
                        <SelectTrigger className="h-8 rounded-lg bg-white text-xs">
                          <SelectValue placeholder={t("trans_trip_select_zone")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">{t("trans_all_zones_combined")}</SelectItem>
                          {zones.map((z) => (
                            <SelectItem key={z.id} value={z.id}>
                              {lang === "ar" ? z.nameAr : z.nameEn}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setTripForm((p) => ({
                            ...p,
                            assignments: p.assignments.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={t("delete")}
                        className="h-8 w-8 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input
                      dir="ltr"
                      value={row.waitingPointEn}
                      onChange={(e) =>
                        setTripForm((p) => ({
                          ...p,
                          assignments: p.assignments.map((a, i) =>
                            i === idx ? { ...a, waitingPointEn: e.target.value } : a,
                          ),
                        }))
                      }
                      placeholder={t("trans_trip_waiting_override_en")}
                      className="h-8 text-xs bg-white"
                    />
                    <Input
                      dir="rtl"
                      value={row.waitingPointAr}
                      onChange={(e) =>
                        setTripForm((p) => ({
                          ...p,
                          assignments: p.assignments.map((a, i) =>
                            i === idx ? { ...a, waitingPointAr: e.target.value } : a,
                          ),
                        }))
                      }
                      placeholder={t("trans_trip_waiting_override_ar")}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
              <Label htmlFor="trip-active" className="text-xs font-medium text-slate-800 cursor-pointer">
                {t("active")}
              </Label>
              <Switch
                id="trip-active"
                checked={tripForm.isActive}
                onCheckedChange={(checked) => setTripForm((p) => ({ ...p, isActive: checked }))}
              />
            </div>

            <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={savingTrip}
                onClick={() => setTripDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" variant="pillPrimary" disabled={savingTrip} className="gap-1.5">
                {savingTrip && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("save")}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Confirm Dialogs ─────────────────────────────────────────── */}
      <ConfirmDialog
        open={Boolean(deletingZone)}
        onOpenChange={(next) => !next && !savingZone && setDeletingZone(null)}
        title={t("trans_zone_delete_title")}
        description={t("trans_zone_delete_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={savingZone}
        onConfirm={() => void handleDeleteZone()}
      />

      <ConfirmDialog
        open={Boolean(deletingBus)}
        onOpenChange={(next) => !next && !savingBus && setDeletingBus(null)}
        title={t("trans_bus_delete_title")}
        description={t("trans_bus_delete_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={savingBus}
        onConfirm={() => void handleDeleteBus()}
      />

      <ConfirmDialog
        open={Boolean(deletingTrip)}
        onOpenChange={(next) => !next && !savingTrip && setDeletingTrip(null)}
        title={t("trans_trip_delete_title")}
        description={t("trans_trip_delete_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={savingTrip}
        onConfirm={() => void handleDeleteTrip()}
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onOpenChange={(next) => !next && !resettingDay && setResetTarget(null)}
        title={t("trans_day_scope_reset_confirm_title")}
        description={
          resetTarget
            ? t("trans_day_scope_reset_confirm_desc").replace(
                "{day}",
                resetTarget.specificDate
                  ? resetTarget.specificDate
                  : resetTarget.dayOfWeek
                    ? t(DAY_FULL_KEY[resetTarget.dayOfWeek])
                    : "",
              )
            : ""
        }
        confirmLabel={t("trans_day_scope_reset_btn")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={resettingDay}
        onConfirm={() => void handleResetDayOverride()}
      />

      <AutoSuggestDialog
        open={autoSuggestOpen}
        onOpenChange={setAutoSuggestOpen}
        termId={termId}
        activeMode={tripEditMode}
        isAdmin={isAdmin}
        initialDay={selectedDayScope === "DEFAULT" ? "SUNDAY" : selectedDayScope}
        examDates={examDateScopeChoices}
        initialExamDate={
          selectedExamDateScope !== "DEFAULT"
            ? selectedExamDateScope
            : (examDateScopeChoices[0] ?? null)
        }
        onApplied={onRefresh}
      />
    </div>
  );
}
