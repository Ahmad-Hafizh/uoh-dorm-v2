import axios from "axios";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { useNotifications } from "@/context/NotificationsContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  AlertTriangle,
  ArrowRight,
  Car,
  Home,
  Navigation,
  CheckCircle2,
  Pencil,
  Check,
  X,
  XCircle,
  Loader2,
} from "lucide-react";
import { FileThumb } from "@/components/shared/FilePreview";
import { toast } from "sonner";
import { DEFAULT_NOTES, defaultGeofence, permissionFormSchema } from "./constants";
import {
  Permission,
  GeofenceSettings,
  PermissionSettings,
  PermissionFormData,
  PermissionType,
} from "./types";
import { isDefaultOrLegacyNote, customZodResolver, getDistanceMeters } from "./utils";

// Determine if 24 hours have passed since scheduled start_date (Auto Start Journey)
function isPast24Hours(startDateStr?: string | null): boolean {
  if (!startDateStr) return false;
  const startMs = new Date(
    startDateStr.includes("T") ? startDateStr : `${startDateStr}T00:00:00+03:00`,
  ).getTime();
  return !isNaN(startMs) && Date.now() - startMs >= 24 * 60 * 60 * 1000;
}

export function usePermissionsPage() {
  const { t, lang } = useI18n();
  const { user, hasAnyScope, hasScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaff =
    workspaceMode === "staff" && hasAnyScope(["permissions:read", "permissions:approve"]);
  const canApprovePermissions = workspaceMode === "staff" && hasScope("permissions:approve");
  const canReadStudents = workspaceMode === "staff" && hasScope("students:read_basic");
  const canDormSettings = workspaceMode === "staff" && hasScope("settings:dorm_manage");
  const isAdmin = !!user && user.role === "admin";
  const currentUserId = user ? user.id : null;
  const [rows, setRows] = useState<Permission[]>([]);
  // true once the first load settled; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [openNew, setOpenNew] = useState(false);
  const [edit, setEdit] = useState<Permission | null>(null);
  const [studentEditTarget, setStudentEditTarget] = useState<Permission | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [iqomahExpiry, setIqomahExpiry] = useState<string | null>(null);
  // Staff/Admin Create-on-Behalf-of-Student states
  const [students, setStudents] = useState<
    { id: string; full_name: string; room_number?: string | null; university_id?: string | null }[]
  >([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [staffInitialStatus, setStaffInitialStatus] = useState<"APPROVED" | "PENDING" | "ACTIVE">(
    "APPROVED",
  );
  const [staffInitialNote, setStaffInitialNote] = useState("");
  const [staffRequireGeofence, setStaffRequireGeofence] = useState(false);
  // Staff/Admin Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  // Shortcut Reject Modal states
  const [rejectTarget, setRejectTarget] = useState<Permission | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [savingReject, setSavingReject] = useState(false);
  // Student Cancel Trip Modal states
  const [cancellingPermission, setCancellingPermission] = useState<Permission | null>(null);
  const [cancellingLoading, setCancellingLoading] = useState(false);
  // Admin Settings states (Approval Note & Geofencing)
  const [openAdminSettings, setOpenAdminSettings] = useState(false);
  const [permissionSettings, setPermissionSettings] = useState<PermissionSettings>({
    default_approval_note: DEFAULT_NOTES[lang] || DEFAULT_NOTES.en,
  });
  const [defaultNoteForm, setDefaultNoteForm] = useState(DEFAULT_NOTES[lang] || DEFAULT_NOTES.en);
  const [geofenceSettings, setGeofenceSettings] = useState<GeofenceSettings>(defaultGeofence);
  const [geofenceForm, setGeofenceForm] = useState<GeofenceSettings>(defaultGeofence);
  const [savingSettings, setSavingSettings] = useState(false);
  // Student Outside Geofence Alert state
  const [outsideGeofenceInfo, setOutsideGeofenceInfo] = useState<{
    distance: number;
    maxRadius: number;
    dormName: string;
    permissionId: string;
  } | null>(null);
  // React Hook Form setup for New Permission
  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PermissionFormData>({
    resolver: customZodResolver(permissionFormSchema),
    defaultValues: {
      permission_type: "OUT_OF_TOWN",
      destination: "",
      transportation_mode: "bus",
      overnight_address: "",
      emergency_contact: "",
      ticket_attachment_id: null,
      start_date: "",
      end_date: "",
      reason: "",
    },
  });
  // React Hook Form setup for Student Edit (Pending)
  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    control: controlEdit,
    watch: watchEdit,
    setValue: setValueEdit,
    reset: resetEdit,
    formState: { errors: errorsEdit },
  } = useForm<PermissionFormData>({
    resolver: customZodResolver(permissionFormSchema),
  });
  const watchedType = watch("permission_type");
  const watchedStartDate = watch("start_date");
  const watchedTicket = watch("ticket_attachment_id");
  const watchedEditType = watchEdit("permission_type");
  const watchedEditTicket = watchEdit("ticket_attachment_id");
  // Fetch Geofence and Permission Settings
  const loadSettings = async () => {
    try {
      const [resGeo, resPerm] = await Promise.allSettled([
        api.get("/settings/geofence"),
        api.get("/settings/permissions"),
      ]);

      if (resGeo.status === "fulfilled" && resGeo.value.data) {
        setGeofenceSettings(resGeo.value.data);
        setGeofenceForm(resGeo.value.data);
      }
      if (resPerm.status === "fulfilled" && resPerm.value.data?.default_approval_note) {
        let note = resPerm.value.data.default_approval_note;
        if (isDefaultOrLegacyNote(note)) {
          note = DEFAULT_NOTES[lang] || DEFAULT_NOTES.en;
        }
        setPermissionSettings({ default_approval_note: note });
        setDefaultNoteForm(note);
      }
    } catch {
      // Use defaults
    }
  };
  // Sync default approval note when app language changes
  useEffect(() => {
    setPermissionSettings((prev) => {
      if (isDefaultOrLegacyNote(prev.default_approval_note)) {
        return { default_approval_note: DEFAULT_NOTES[lang] || DEFAULT_NOTES.en };
      }
      return prev;
    });
    setDefaultNoteForm((prev) => {
      if (isDefaultOrLegacyNote(prev)) {
        return DEFAULT_NOTES[lang] || DEFAULT_NOTES.en;
      }
      return prev;
    });
  }, [lang]);
  // Fetch student profile for Iqomah Expiry validation
  useEffect(() => {
    loadSettings();
    if (user && user.role === "student" && !isStaff) {
      api
        .get("/students/me")
        .then((res) => {
          if (res.data?.iqomah_expiry) {
            setIqomahExpiry(res.data.iqomah_expiry);
          }
        })
        .catch(() => {
          api
            .get("/dashboard/student")
            .then((res) => {
              if (res.data?.profile?.iqomah_expiry) {
                setIqomahExpiry(res.data.profile.iqomah_expiry);
              }
            })
            .catch(() => {});
        });
    }
  }, [user, isStaff]);
  // Iqomah 3-month validation for VACATION
  const isIqomahExpiringSoon = useMemo(() => {
    if (watchedType !== "VACATION" || !iqomahExpiry) return false;
    const baseDate = watchedStartDate ? new Date(watchedStartDate) : new Date();
    const expDate = new Date(iqomahExpiry);
    const diffTime = expDate.getTime() - baseDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays < 90;
  }, [watchedType, watchedStartDate, iqomahExpiry]);
  const loadedRef = useRef(false);
  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      try {
        const res = await api.get<Permission[]>("/permissions", {
          params: isStaff ? { view: "staff" } : undefined,
        });
        setRows(res.data);
        setLoadError(null);
        setLoaded(true);
        if (!silent) {
          void refreshNotifications();
        }
      } catch (e) {
        const errMsg = formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined);
        if (!loadedRef.current) {
          setLoadError(errMsg);
          setLoaded(true);
        } else if (!silent) {
          toast.error(errMsg);
        }
      }
    },
    [refreshNotifications, isStaff],
  );

  const retryLoad = useCallback(async () => {
    setRetrying(true);
    try {
      await load();
    } finally {
      setRetrying(false);
    }
  }, [load]);

  const patchLocalRow = useCallback((updated: Permission) => {
    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  useEffect(() => {
    void load();
    if (user && user.role === "student" && !isStaff) void markRead("permissions");
    if (!user) return;

    if (canApprovePermissions && canReadStudents) {
      api
        .get<
          { id: string; full_name: string; room_number?: string | null; university_id?: string | null }[]
        >("/students")
        .then((res) =>
          setStudents((res.data || []).filter((s) => isAdmin || s.id !== user.id)),
        )
        .catch(() => {});
    }

    const refreshLive = () => {
      if (document.visibilityState !== "visible") return;
      void load({ silent: true });
    };

    const timer = window.setInterval(refreshLive, 15_000);
    window.addEventListener("focus", refreshLive);
    document.addEventListener("visibilitychange", refreshLive);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshLive);
      document.removeEventListener("visibilitychange", refreshLive);
    };
  }, [user, isAdmin, isStaff, canApprovePermissions, canReadStudents, load, markRead]);
  const onSubmit = async (data: PermissionFormData) => {
    const staffCreateOnBehalf = isStaff && canApprovePermissions;
    if (staffCreateOnBehalf && !selectedStudentId) {
      toast.error(lang === "ar" ? "يرجى اختيار الطالب" : "Please select a student");
      return;
    }
    if (staffCreateOnBehalf && !isAdmin && selectedStudentId === currentUserId) {
      toast.error(t("self_action_forbidden"));
      return;
    }
    setSaving(true);
    try {
      const payload = staffCreateOnBehalf
        ? {
            ...data,
            student_id: selectedStudentId,
            status: staffInitialStatus,
            admin_note: staffInitialNote.trim() || undefined,
            require_geofence: staffRequireGeofence,
          }
        : data;
      await api.post("/permissions", payload);
      toast.success(t("perm_submitted_toast"));
      setOpenNew(false);
      setSelectedStudentId("");
      setStaffInitialStatus("APPROVED");
      setStaffInitialNote("");
      setStaffRequireGeofence(false);
      reset({
        permission_type: "OUT_OF_TOWN",
        destination: "",
        transportation_mode: "bus",
        overnight_address: "",
        emergency_contact: "",
        ticket_attachment_id: null,
        start_date: "",
        end_date: "",
        reason: "",
      });
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  // Student Edit Dialog Open
  const openEditDialogForStudent = (perm: Permission) => {
    setStudentEditTarget(perm);
    resetEdit({
      permission_type: (perm.permission_type as PermissionType) || "OUT_OF_TOWN",
      destination: perm.destination || "",
      transportation_mode: perm.transportation_mode || "bus",
      overnight_address: perm.overnight_address || "",
      emergency_contact: perm.emergency_contact || "",
      ticket_attachment_id: perm.ticket_attachment_id || null,
      start_date: perm.start_date || "",
      end_date: perm.end_date || "",
      reason: perm.reason || "",
    });
  };
  // Student Submit Edit
  const onSubmitStudentEdit = async (data: PermissionFormData) => {
    if (!studentEditTarget) return;
    setSaving(true);
    try {
      const res = await api.patch<Permission>(`/permissions/${studentEditTarget.id}`, data);
      patchLocalRow(res.data);
      toast.success(t("permission_updated"));
      setStudentEditTarget(null);
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  // Staff Review Dialog Submit
  const submitEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!edit) return;
    setSaving(true);
    try {
      const res = await api.patch<Permission>(
        `/permissions/${edit.id}`,
        {
          status: edit.status,
          admin_note: edit.admin_note,
          require_geofence: Boolean(edit.require_geofence),
        },
        { params: { view: "staff" } },
      );
      patchLocalRow(res.data);
      toast.success(t("permission_updated"));
      setEdit(null);
      void refreshNotifications();
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  // Staff Shortcut 1: One-Click Approve with Localized Default Admin Note
  const handleQuickStaffApprove = async (permissionId: string) => {
    setActionLoadingId(permissionId);
    try {
      const currentNote = permissionSettings.default_approval_note?.trim();
      const noteToSend = isDefaultOrLegacyNote(currentNote)
        ? DEFAULT_NOTES[lang] || DEFAULT_NOTES.en
        : currentNote!;

      const res = await api.patch<Permission>(
        `/permissions/${permissionId}`,
        {
          status: "APPROVED",
          admin_note: noteToSend,
        },
        { params: { view: "staff" } },
      );
      patchLocalRow(res.data);
      toast.success(t("permission_approved_quick"));
      void refreshNotifications();
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setActionLoadingId(null);
    }
  };
  // Staff Shortcut 1b: One-Click Log Return (Mark COMPLETED)
  const handleQuickMarkReturned = async (permissionId: string) => {
    setActionLoadingId(permissionId);
    try {
      const res = await api.patch<Permission>(
        `/permissions/${permissionId}`,
        {
          status: "COMPLETED",
        },
        { params: { view: "staff" } },
      );
      patchLocalRow(res.data);
      toast.success(t("dash_overstay_resolved"));
      void refreshNotifications();
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setActionLoadingId(null);
    }
  };
  // Staff Shortcut 2: Confirm Reject Modal Submit (Note is Optional)
  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setSavingReject(true);
    try {
      const res = await api.patch<Permission>(
        `/permissions/${rejectTarget.id}`,
        {
          status: "REJECTED",
          admin_note: rejectNote.trim(),
        },
        { params: { view: "staff" } },
      );
      patchLocalRow(res.data);
      toast.success(t("permission_rejected_quick"));
      setRejectTarget(null);
      void refreshNotifications();
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingReject(false);
    }
  };
  // Student Cancel Journey: Confirm Cancel Modal Submit
  const handleConfirmCancelTrip = async () => {
    if (!cancellingPermission) return;
    setCancellingLoading(true);
    try {
      const res = await api.patch<Permission>(`/permissions/${cancellingPermission.id}`, {
        status: "CANCELLED",
        admin_note: "Trip cancelled by student",
      });
      patchLocalRow(res.data);
      toast.success(t("trip_cancelled_success"));
      setCancellingPermission(null);
      void refreshNotifications();
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setCancellingLoading(false);
    }
  };
  // Student Self Check-in ("Mulai Perjalanan": APPROVED -> ACTIVE)
  const handleStartJourney = async (permissionId: string) => {
    setActionLoadingId(permissionId);
    try {
      const res = await api.patch<Permission>(`/permissions/${permissionId}`, { status: "ACTIVE" });
      patchLocalRow(res.data);
      toast.success(t("perm_journey_started_toast"));
      void load({ silent: true });
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setActionLoadingId(null);
    }
  };
  // Student Self Check-out ("Saya Sudah Kembali" / Arrived) with Geofencing Validation
  const handleStudentReturnWithGeofence = async (permissionId: string) => {
    setActionLoadingId(permissionId);
    try {
      let geo = geofenceSettings;
      try {
        const res = await api.get("/settings/geofence");
        if (res.data) {
          geo = res.data;
          setGeofenceSettings(res.data);
        }
      } catch {
        // Fallback to local state
      }

      // If global geofencing AND this permission's require_geofence are both enabled, verify GPS coordinates
      const targetPerm = rows.find((r) => r.id === permissionId);
      if (geo && geo.enabled && targetPerm?.require_geofence) {
        if (!("geolocation" in navigator)) {
          toast.error(t("geolocation_not_supported"));
          setActionLoadingId(null);
          return;
        }

        toast.info(t("verifying_location"));

        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            const dist = getDistanceMeters(latitude, longitude, geo.latitude, geo.longitude);

            // Outside geofence radius!
            if (dist > geo.radius_meters) {
              setOutsideGeofenceInfo({
                distance: dist,
                maxRadius: geo.radius_meters,
                dormName: geo.name,
                permissionId,
              });
              setActionLoadingId(null);
              return;
            }

            // Inside geofence radius! Complete return
            try {
              const res = await api.patch<Permission>(`/permissions/${permissionId}`, {
                status: "COMPLETED",
                latitude,
                longitude,
                distance_meters: dist,
              });
              patchLocalRow(res.data);
              toast.success(t("location_verified") + ` (${dist}m)`);
              void load({ silent: true });
            } catch (e) {
              toast.error(
                formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined),
              );
            } finally {
              setActionLoadingId(null);
            }
          },
          (error) => {
            setActionLoadingId(null);
            let msg = t("gps_error");
            if (error.code === error.PERMISSION_DENIED) {
              msg = t("gps_permission_denied");
            }
            toast.error(msg);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        );
      } else {
        // Geofencing is disabled, check-in directly
        const res = await api.patch<Permission>(`/permissions/${permissionId}`, {
          status: "COMPLETED",
        });
        patchLocalRow(res.data);
        toast.success(t("perm_returned_toast"));
        void load({ silent: true });
        setActionLoadingId(null);
      }
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      setActionLoadingId(null);
    }
  };
  // Admin Capture Current Location for Geofence
  const handleCaptureAdminLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error(t("geolocation_not_supported"));
      return;
    }
    toast.info(t("acquiring_gps"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeofenceForm((prev) => ({
          ...prev,
          latitude: parseFloat(pos.coords.latitude.toFixed(6)),
          longitude: parseFloat(pos.coords.longitude.toFixed(6)),
        }));
        toast.success(t("gps_acquired"));
      },
      () => {
        toast.error(t("gps_error"));
      },
      { enableHighAccuracy: true },
    );
  };
  // Save Admin Settings (Both Default Note & Geofencing)
  const handleSaveAdminSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const [resPerm, resGeo] = await Promise.all([
        api.patch("/settings/permissions", {
          default_approval_note: defaultNoteForm.trim(),
        }),
        api.patch("/settings/geofence", geofenceForm),
      ]);

      if (resPerm.data) {
        setPermissionSettings(resPerm.data);
      }
      if (resGeo.data) {
        setGeofenceSettings(resGeo.data);
      }
      toast.success(t("geofence_saved"));
      setOpenAdminSettings(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingSettings(false);
    }
  };
  // Current YYYY-MM-DD in Asia/Riyadh (matches server-side start_date enforcement)
  const todayRiyadhStr = () =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  // Determine if today is on or after start_date
  const isStartReached = (startDateStr: string) => {
    return startDateStr.slice(0, 10) <= todayRiyadhStr();
  };
  // Determine if end_date has passed (Overdue / Overstay)
  const isPastEndDate = (endDateStr?: string | null): boolean => {
    if (!endDateStr) return false;
    return endDateStr.slice(0, 10) < todayRiyadhStr();
  };
  // Filtered rows for Staff/Admin
  const filteredStaffRows = useMemo(() => {
    const today = todayRiyadhStr();
    return rows.filter((r) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchUser = r.user_name?.toLowerCase().includes(q);
        const matchRoom = r.room_number?.toLowerCase().includes(q);
        const matchDest = r.destination?.toLowerCase().includes(q);
        const matchAddr = r.overnight_address?.toLowerCase().includes(q);
        const matchReason = r.reason?.toLowerCase().includes(q);
        if (!matchUser && !matchRoom && !matchDest && !matchAddr && !matchReason) {
          return false;
        }
      }
      if (filterStatus !== "ALL") {
        const normStatus = (r.status || "").toUpperCase();
        const effectiveStatus =
          normStatus === "APPROVED" && isPast24Hours(r.start_date) ? "ACTIVE" : normStatus;
        const isOverdue =
          (effectiveStatus === "ACTIVE" || effectiveStatus === "APPROVED") &&
          !!r.end_date &&
          r.end_date.slice(0, 10) < today;
        if (filterStatus === "OVERDUE") {
          if (!isOverdue) return false;
        } else if (effectiveStatus !== filterStatus) {
          return false;
        }
      }
      if (filterType !== "ALL") {
        if ((r.permission_type || "").toUpperCase() !== filterType) {
          return false;
        }
      }
      return true;
    });
  }, [rows, searchQuery, filterStatus, filterType]);

  // Live Staff KPI Stats (reconciled from loaded permissions)
  const staffStats = useMemo(() => {
    const today = todayRiyadhStr();
    const monthPrefix = today.slice(0, 7);
    const tomorrow = new Date(`${today}T00:00:00+03:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = tomorrow.toISOString().slice(0, 10);

    let active = 0;
    let domesticActive = 0;
    let internationalActive = 0;
    let pending = 0;
    let departingSoon = 0;
    let overdue = 0;
    let completedMonth = 0;
    let completedTotal = 0;

    for (const r of rows) {
      const norm = (r.status || "").toUpperCase();
      const effective = norm === "APPROVED" && isPast24Hours(r.start_date) ? "ACTIVE" : norm;
      const isRowOverdue =
        (effective === "ACTIVE" || effective === "APPROVED") &&
        !!r.end_date &&
        r.end_date.slice(0, 10) < today;

      if (effective === "ACTIVE") {
        active += 1;
        if ((r.permission_type || "").toUpperCase() === "VACATION") {
          internationalActive += 1;
        } else {
          domesticActive += 1;
        }
      }
      if (effective === "PENDING") {
        pending += 1;
        const sd = (r.start_date || "").slice(0, 10);
        if (sd && sd >= today && sd <= tomorrowIso) departingSoon += 1;
      }
      if (isRowOverdue) overdue += 1;
      if (effective === "COMPLETED") {
        completedTotal += 1;
        if ((r.updated_at || r.end_date || "").slice(0, 7) === monthPrefix) {
          completedMonth += 1;
        }
      }
    }

    return {
      total: rows.length,
      active,
      domesticActive,
      internationalActive,
      pending,
      departingSoon,
      overdue,
      completedMonth,
      completedTotal,
    };
  }, [rows]);

  const handleExportCsv = () => {
    const csvRows: string[][] = [
      ["Student", "Room", "Type", "Destination", "Transport", "Start Date", "End Date", "Status", "Admin Note"],
      ...filteredStaffRows.map((r) => [
        r.user_name || "",
        r.room_number || "",
        r.permission_type || "",
        r.destination || r.overnight_address || "",
        r.transportation_mode || "",
        r.start_date || "",
        r.end_date || "",
        r.status || "",
        r.admin_note || "",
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
    a.download = `uoh-dorm-permissions-${todayRiyadhStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  // Grouped rows for Student
  const activeStudentRows = useMemo(() => {
    return rows.filter((r) =>
      ["PENDING", "APPROVED", "ACTIVE"].includes((r.status || "").toUpperCase()),
    );
  }, [rows]);
  const historyStudentRows = useMemo(() => {
    return rows.filter((r) =>
      ["COMPLETED", "REJECTED", "CANCELLED"].includes((r.status || "").toUpperCase()),
    );
  }, [rows]);
  // Render individual permission card
  const renderPermissionCard = (r: Permission) => {
    const normStatus = (r.status || "").toUpperCase();
    const normType = (r.permission_type || "").toUpperCase();
    const isAutoStarted = normStatus === "APPROVED" && isPast24Hours(r.start_date);
    const effectiveStatus = isAutoStarted ? "ACTIVE" : normStatus;
    const isCurrentlyActive = effectiveStatus === "ACTIVE";
    const canStart =
      !isCurrentlyActive && normStatus === "APPROVED" && isStartReached(r.start_date);
    const isOverdue = isCurrentlyActive && isPastEndDate(r.end_date);

    const isActionBusy = actionLoadingId === r.id;

    return (
      <Card
        key={r.id}
        className={`p-4 sm:p-5 transition-all ${
          isOverdue
            ? "border-rose-300 bg-rose-50/40 ring-1 ring-rose-200"
            : isCurrentlyActive
              ? "border-emerald-300 bg-emerald-50/30 ring-1 ring-emerald-200"
              : "hover:border-primary/30"
        }`}
        data-testid={`perm-${r.id}`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone="info"
                label={t(normType) || t(r.permission_type) || normType}
              />
              <StatusBadge
                status={effectiveStatus}
                dot={isCurrentlyActive}
                label={t(effectiveStatus) || t(effectiveStatus.toLowerCase()) || effectiveStatus}
              />
              {isOverdue && <StatusBadge status="overstay" dot className="animate-pulse" />}
              {isStaff && (
                <span className="text-xs font-medium text-muted-foreground">· {r.user_name}</span>
              )}
            </div>

            <h3 className="mt-2 text-base font-semibold text-slate-900">
              {r.destination || r.overnight_address || t(normType) || t("perm_trip_fallback")}
            </h3>

            {/* Contextual Dynamic Details */}
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              {r.transportation_mode && (
                <span className="inline-flex items-center gap-1">
                  <Car className="h-3.5 w-3.5 text-slate-400" />
                  <span>{t(`transport_${r.transportation_mode}`) || r.transportation_mode}</span>
                </span>
              )}
              {r.overnight_address && (
                <span className="inline-flex items-center gap-1">
                  <Home className="h-3.5 w-3.5 text-slate-400" />
                  <span>{r.overnight_address}</span>
                </span>
              )}
              {r.emergency_contact && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <span>{t("emergency_contact")}:</span>
                  <span dir="ltr" className="tabular-nums">
                    {r.emergency_contact}
                  </span>
                </span>
              )}
            </div>

            <div className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm text-slate-600 tabular-nums">
              <span dir="ltr">{r.start_date}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 rtl-flip" />
              <span dir="ltr">{r.end_date}</span>
            </div>

            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{r.reason}</p>

            {/* Ticket Preview if attached */}
            {r.ticket_attachment_id && (
              <div className="mt-2.5">
                <FileThumb
                  fileId={r.ticket_attachment_id}
                  label={t("ticket_attachment")}
                  testid={`ticket-file-${r.id}`}
                />
              </div>
            )}

            {/* Admin Note */}
            {r.admin_note && (
              <div className="mt-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-3">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {t("admin_note")}
                </div>
                <div className="text-sm text-slate-700">{r.admin_note}</div>
              </div>
            )}

            {/* Late Return Alert Warning */}
            {isOverdue && (
              <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-rose-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="text-xs">
                  <div className="font-semibold">{t("late_return_alert_title")}</div>
                  <div className="mt-0.5 leading-relaxed text-rose-800">
                    {t("late_return_alert_student_desc").replace("{date}", r.end_date)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex w-full sm:w-auto flex-wrap items-center justify-end gap-2 shrink-0">
            {/* Staff Quick Action Shortcuts & Review */}
            {isStaff && (
              <>
                {normStatus === "PENDING" && canApprovePermissions && (
                  <>
                    <Button
                      size="sm"
                      className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                      disabled={isActionBusy || (!isAdmin && r.user_id === currentUserId)}
                      title={!isAdmin && r.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                      onClick={() => handleQuickStaffApprove(r.id)}
                      data-testid={`quick-approve-${r.id}`}
                    >
                      {isActionBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>{t("approve")}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="gap-1.5"
                      disabled={isActionBusy || (!isAdmin && r.user_id === currentUserId)}
                      title={!isAdmin && r.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                      onClick={() => {
                        setRejectTarget(r);
                        setRejectNote("");
                      }}
                      data-testid={`quick-reject-${r.id}`}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t("reject")}</span>
                    </Button>
                  </>
                )}
                {canApprovePermissions && (
                  <Button
                    variant="pillSecondary"
                    size="sm"
                    disabled={!isAdmin && r.user_id === currentUserId}
                    title={!isAdmin && r.user_id === currentUserId ? t("self_action_forbidden") : undefined}
                    onClick={() => setEdit({ ...r })}
                    data-testid={`review-perm-${r.id}`}
                  >
                    {t("update")}
                  </Button>
                )}
              </>
            )}

            {/* Student Edit Button when status is PENDING */}
            {!isStaff && normStatus === "PENDING" && (
              <Button
                variant="pillSecondary"
                size="sm"
                className="gap-1.5"
                onClick={() => openEditDialogForStudent(r)}
                data-testid={`edit-perm-${r.id}`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{t("edit")}</span>
              </Button>
            )}

            {/* Student Self Check-in / Check-out / Cancel Buttons */}
            {!isStaff && canStart && (
              <Button
                size="sm"
                className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={isActionBusy}
                onClick={() => handleStartJourney(r.id)}
                data-testid={`start-journey-${r.id}`}
              >
                {isActionBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                <span>{t("start_journey")}</span>
              </Button>
            )}

            {!isStaff && normStatus === "APPROVED" && !isAutoStarted && (
              <Button
                variant="pillSecondary"
                size="sm"
                className="gap-1.5 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                disabled={isActionBusy}
                onClick={() => setCancellingPermission(r)}
                data-testid={`cancel-trip-${r.id}`}
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>{t("cancel_trip")}</span>
              </Button>
            )}

            {!isStaff && isCurrentlyActive && (
              <Button
                variant="pillPrimary"
                size="sm"
                className="gap-1.5"
                disabled={isActionBusy}
                onClick={() => handleStudentReturnWithGeofence(r.id)}
                data-testid={`return-journey-${r.id}`}
              >
                {isActionBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{t("i_have_returned")}</span>
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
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
    refreshNotifications,
    isStaff,
    canApprovePermissions,
    canDormSettings,
    isAdmin,
    rows,
    setRows,
    openNew,
    setOpenNew,
    edit,
    setEdit,
    studentEditTarget,
    setStudentEditTarget,
    saving,
    setSaving,
    actionLoadingId,
    setActionLoadingId,
    iqomahExpiry,
    setIqomahExpiry,
    students,
    selectedStudentId,
    setSelectedStudentId,
    staffInitialStatus,
    setStaffInitialStatus,
    staffInitialNote,
    setStaffInitialNote,
    staffRequireGeofence,
    setStaffRequireGeofence,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterType,
    setFilterType,
    rejectTarget,
    setRejectTarget,
    rejectNote,
    setRejectNote,
    savingReject,
    setSavingReject,
    cancellingPermission,
    setCancellingPermission,
    cancellingLoading,
    setCancellingLoading,
    openAdminSettings,
    setOpenAdminSettings,
    permissionSettings,
    setPermissionSettings,
    defaultNoteForm,
    setDefaultNoteForm,
    geofenceSettings,
    setGeofenceSettings,
    geofenceForm,
    setGeofenceForm,
    savingSettings,
    setSavingSettings,
    outsideGeofenceInfo,
    setOutsideGeofenceInfo,
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    errors,
    registerEdit,
    handleSubmitEdit,
    controlEdit,
    watchEdit,
    setValueEdit,
    resetEdit,
    errorsEdit,
    watchedType,
    watchedStartDate,
    watchedTicket,
    watchedEditType,
    watchedEditTicket,
    loadSettings,
    isIqomahExpiringSoon,
    load,
    onSubmit,
    openEditDialogForStudent,
    onSubmitStudentEdit,
    submitEdit,
    handleQuickStaffApprove,
    handleQuickMarkReturned,
    handleConfirmReject,
    handleConfirmCancelTrip,
    handleStartJourney,
    handleStudentReturnWithGeofence,
    handleCaptureAdminLocation,
    handleSaveAdminSettings,
    handleExportCsv,
    isStartReached,
    isPast24Hours,
    isPastEndDate,
    filteredStaffRows,
    staffStats,
    activeStudentRows,
    historyStudentRows,
    renderPermissionCard,
  };
}

export type PermissionsPageState = ReturnType<typeof usePermissionsPage>;
