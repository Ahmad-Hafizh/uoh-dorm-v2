import axios from "axios";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Car,
  Home,
  Navigation,
  CheckCircle2,
  Pencil,
  Check,
  X,
  XCircle,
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
import { statusBadge } from "../_components/statusBadge";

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
  const { user } = useAuth();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const isAdmin = !!user && user.role === "admin";
  const [rows, setRows] = useState<Permission[]>([]);
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [openNew, setOpenNew] = useState(false);
  const [edit, setEdit] = useState<Permission | null>(null);
  const [studentEditTarget, setStudentEditTarget] = useState<Permission | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [iqomahExpiry, setIqomahExpiry] = useState<string | null>(null);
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
    if (user && user.role === "student") {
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
  }, [user]);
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
        const res = await api.get<Permission[]>("/permissions");
        setRows(res.data);
        setLoaded(true);
        if (!silent) {
          void refreshNotifications();
        }
      } catch (e) {
        if (!silent && loadedRef.current)
          toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      }
    },
    [refreshNotifications],
  );

  const patchLocalRow = useCallback((updated: Permission) => {
    setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  useEffect(() => {
    void load();
    if (user && user.role === "student") void markRead("permissions");
    if (!user) return;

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
  }, [user, load, markRead]);
  const onSubmit = async (data: PermissionFormData) => {
    setSaving(true);
    try {
      await api.post("/permissions", data);
      toast.success(t("submit") + " OK");
      setOpenNew(false);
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
      const res = await api.patch<Permission>(`/permissions/${edit.id}`, {
        status: edit.status,
        admin_note: edit.admin_note,
      });
      patchLocalRow(res.data);
      toast.success("Updated");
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

      const res = await api.patch<Permission>(`/permissions/${permissionId}`, {
        status: "APPROVED",
        admin_note: noteToSend,
      });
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
  // Staff Shortcut 2: Confirm Reject Modal Submit (Note is Optional)
  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setSavingReject(true);
    try {
      const res = await api.patch<Permission>(`/permissions/${rejectTarget.id}`, {
        status: "REJECTED",
        admin_note: rejectNote.trim(),
      });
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
      toast.success(t("start_journey") + " OK");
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

      // If geofencing is enabled, verify GPS coordinates
      if (geo && geo.enabled) {
        if (!("geolocation" in navigator)) {
          toast.error("Geolocation is not supported by your browser");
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
        toast.success(t("i_have_returned") + " OK");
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
      toast.error("Geolocation is not supported");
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
    return rows.filter((r) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchUser = r.user_name?.toLowerCase().includes(q);
        const matchDest = r.destination?.toLowerCase().includes(q);
        const matchAddr = r.overnight_address?.toLowerCase().includes(q);
        const matchReason = r.reason?.toLowerCase().includes(q);
        if (!matchUser && !matchDest && !matchAddr && !matchReason) {
          return false;
        }
      }
      if (filterStatus !== "ALL") {
        const normStatus = (r.status || "").toUpperCase();
        const effectiveStatus =
          normStatus === "APPROVED" && isPast24Hours(r.start_date) ? "ACTIVE" : normStatus;
        if (effectiveStatus !== filterStatus) {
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

    return (
      <Card
        key={r.id}
        className={`p-5 border-slate-200 transition-all ${
          isOverdue
            ? "ring-2 ring-rose-500/50 bg-rose-50/30 border-rose-300"
            : isCurrentlyActive
              ? "ring-2 ring-emerald-500/30 bg-emerald-50/20"
              : "hover:border-primary/30"
        }`}
        data-testid={`perm-${r.id}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="secondary"
                className="bg-primary/10 text-primary hover:bg-primary/15 text-[10px]"
              >
                {t(normType) || t(r.permission_type) || normType}
              </Badge>
              {statusBadge(effectiveStatus, t)}
              {isOverdue && (
                <Badge
                  variant="destructive"
                  className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] gap-1 animate-pulse"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {t("overstay_badge")}
                </Badge>
              )}
              {isStaff && <span className="text-xs text-muted-foreground">· {r.user_name}</span>}
            </div>

            <h3 className="text-base font-semibold mt-2 text-slate-900">
              {r.destination || r.overnight_address || t(normType) || "Trip"}
            </h3>

            {/* Contextual Dynamic Details */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
              {r.transportation_mode && (
                <span className="inline-flex items-center gap-1">
                  <Car className="h-3.5 w-3.5 text-slate-400" />
                  {t(`transport_${r.transportation_mode}`) || r.transportation_mode}
                </span>
              )}
              {r.overnight_address && (
                <span className="inline-flex items-center gap-1">
                  <Home className="h-3.5 w-3.5 text-slate-400" />
                  {r.overnight_address}
                </span>
              )}
              {r.emergency_contact && (
                <span className="text-slate-500">
                  {t("emergency_contact")}: {r.emergency_contact}
                </span>
              )}
            </div>

            <div className="text-sm text-slate-600 mt-1 tabular-nums font-mono">
              {r.start_date} → {r.end_date}
            </div>

            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{r.reason}</p>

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
              <div className="mt-3 rounded-md bg-slate-50 border border-slate-200 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
                  {t("admin_note")}
                </div>
                <div className="text-sm text-slate-700">{r.admin_note}</div>
              </div>
            )}

            {/* Late Return Alert Warning */}
            {isOverdue && (
              <div className="mt-3 rounded-md bg-rose-100/90 border border-rose-300 p-3 flex items-start gap-2.5 text-rose-900">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-semibold">{t("late_return_alert_title")}</div>
                  <div className="mt-0.5 text-rose-800 leading-relaxed">
                    {t("late_return_alert_student_desc").replace("{date}", r.end_date)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            {/* Staff Quick Action Shortcuts & Review */}
            {isStaff && (
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {normStatus === "PENDING" && (
                  <>
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 h-8 px-2.5 text-xs"
                      disabled={actionLoadingId === r.id}
                      onClick={() => handleQuickStaffApprove(r.id)}
                      data-testid={`quick-approve-${r.id}`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t("approve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="gap-1 h-8 px-2.5 text-xs"
                      disabled={actionLoadingId === r.id}
                      onClick={() => {
                        setRejectTarget(r);
                        setRejectNote("");
                      }}
                      data-testid={`quick-reject-${r.id}`}
                    >
                      <X className="h-3.5 w-3.5" />
                      {t("reject")}
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setEdit({ ...r })}
                  data-testid={`review-perm-${r.id}`}
                >
                  {t("update")}
                </Button>
              </div>
            )}

            {/* Student Edit Button when status is PENDING */}
            {!isStaff && normStatus === "PENDING" && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 h-8 text-xs"
                onClick={() => openEditDialogForStudent(r)}
                data-testid={`edit-perm-${r.id}`}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("edit")}
              </Button>
            )}

            {/* Student Self Check-in / Check-out / Cancel Buttons */}
            {!isStaff && canStart && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                disabled={actionLoadingId === r.id}
                onClick={() => handleStartJourney(r.id)}
                data-testid={`start-journey-${r.id}`}
              >
                <Navigation className="h-3.5 w-3.5" />
                {t("start_journey")}
              </Button>
            )}

            {!isStaff && normStatus === "APPROVED" && !isAutoStarted && (
              <Button
                variant="outline"
                size="sm"
                className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 h-8 text-xs"
                disabled={actionLoadingId === r.id}
                onClick={() => setCancellingPermission(r)}
                data-testid={`cancel-trip-${r.id}`}
              >
                <XCircle className="h-3.5 w-3.5" />
                {t("cancel_trip")}
              </Button>
            )}

            {!isStaff && isCurrentlyActive && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                disabled={actionLoadingId === r.id}
                onClick={() => handleStudentReturnWithGeofence(r.id)}
                data-testid={`return-journey-${r.id}`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t("i_have_returned")}
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  };

  return {
    loaded,
    t,
    lang,
    user,
    markRead,
    refreshNotifications,
    isStaff,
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
    handleConfirmReject,
    handleConfirmCancelTrip,
    handleStartJourney,
    handleStudentReturnWithGeofence,
    handleCaptureAdminLocation,
    handleSaveAdminSettings,
    isStartReached,
    isPast24Hours,
    isPastEndDate,
    filteredStaffRows,
    activeStudentRows,
    historyStudentRows,
    renderPermissionCard,
  };
}

export type PermissionsPageState = ReturnType<typeof usePermissionsPage>;
