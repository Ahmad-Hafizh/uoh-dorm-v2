import axios from "axios";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { api, formatApiError } from "@/lib/api";
import { normalizeSaudiMobile } from "@/lib/phone";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { toast } from "sonner";
import {
  ResidenceStatus,
  AcademicStatus,
  ResidencyType,
  ProfileEditSettings,
  ProfileData,
  ProfileProps,
} from "./types";
import { defaultProfileEditSettings } from "./constants";

function subscribePopstate(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function getQueryIdSnapshot() {
  return new URLSearchParams(window.location.search).get("id") ?? "";
}

function getServerQueryIdSnapshot() {
  return "__ssr__";
}

export function useProfilePage({ initialProfile }: ProfileProps = {}) {
  const { user, reload } = useAuth();
  const { t, lang } = useI18n();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(initialProfile || null);
  const currentUser = user || null;
  const userRole = (currentUser?.role || "").toUpperCase();
  const isStudent = userRole === "STUDENT" || currentUser?.role === "student";
  const isStaffOrAdmin = userRole === "ADMIN" || userRole === "STAFF";
  const isAdmin = userRole === "ADMIN" || currentUser?.role === "admin";
  const [clearedQueryId, setClearedQueryId] = useState(false);
  const rawQuerySnapshot = useSyncExternalStore(
    subscribePopstate,
    getQueryIdSnapshot,
    getServerQueryIdSnapshot,
  );
  const queryReady = Boolean(initialProfile) || rawQuerySnapshot !== "__ssr__";
  const queryId =
    isStaffOrAdmin && !clearedQueryId && rawQuerySnapshot && rawQuerySnapshot !== "__ssr__"
      ? rawQuerySnapshot
      : null;
  const [loadingProfile, setLoadingProfile] = useState(!initialProfile);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const loadSeqRef = useRef(0);

  // Permissions settings state
  const [permissions, setPermissions] = useState<ProfileEditSettings>(defaultProfileEditSettings);
  const [permissionsForm, setPermissionsForm] = useState<ProfileEditSettings>(
    defaultProfileEditSettings,
  );
  const [savingPermissions, setSavingPermissions] = useState(false);

  // Admin/Staff Account Edit Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountForm, setAccountForm] = useState({ name: "", currentPassword: "", password: "" });
  const [savingAccount, setSavingAccount] = useState(false);

  // Student Edit Profile Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    arabicName: string;
    englishName: string;
    phone: string;
    nationality: string;
    universityId: string;
    programStudy: string;
    academicYear: string;
    arrivalDate: string;
    residenceStatus: ResidenceStatus;
    roomNumber: string;
    address: string;
    passportNumber: string;
    passportExpiry: string;
    iqamahNumber: string;
    iqamahExpiry: string;
  }>({
    arabicName: "",
    englishName: "",
    phone: "",
    nationality: "",
    universityId: "",
    programStudy: "",
    academicYear: "",
    arrivalDate: "",
    residenceStatus: "INSIDE_SAKAN",
    roomNumber: "",
    address: "",
    passportNumber: "",
    passportExpiry: "",
    iqamahNumber: "",
    iqamahExpiry: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [programs, setPrograms] = useState<
    { id: string; nameEn: string; nameAr: string | null; active?: boolean }[]
  >([]);

  const loadData = useCallback(async () => {
    if (!initialProfile && (!queryReady || user === null)) return;

    const seq = ++loadSeqRef.current;

    // Load auxiliary data (study programs) without blocking core view
    const programsPromise = api
      .get("/programs")
      .then((r) => {
        if (seq === loadSeqRef.current && Array.isArray(r.data)) {
          setPrograms(r.data);
        }
      })
      .catch(() => {
        // Non-critical lookup: fallback to raw program string if unavailable
      });

    const loadPermissions = async () => {
      const r = await api.get("/settings/profile-permissions");
      if (seq === loadSeqRef.current && r.data) {
        setPermissions(r.data);
        setPermissionsForm(r.data);
      }
    };

    try {
      if (initialProfile) {
        await Promise.allSettled([loadPermissions(), programsPromise]);
        if (seq === loadSeqRef.current) {
          setProfile(initialProfile);
          setLoadError(null);
        }
        return;
      }

      if (isStudent) {
        const [studentRes] = await Promise.all([
          api.get("/students/me"),
          loadPermissions().catch(() => {}),
          programsPromise,
        ]);
        if (seq === loadSeqRef.current) {
          setProfile(studentRes.data);
          setLoadError(null);
        }
      } else if (queryId) {
        const [studentRes] = await Promise.all([
          api.get(`/students/${encodeURIComponent(queryId)}`),
          loadPermissions().catch(() => {}),
          programsPromise,
        ]);
        if (seq === loadSeqRef.current) {
          setProfile(studentRes.data);
          setLoadError(null);
        }
      } else {
        if (isAdmin) {
          await loadPermissions();
        } else {
          await Promise.resolve();
        }
        if (seq === loadSeqRef.current) {
          setProfile(null);
          setLoadError(null);
        }
      }
    } catch (e) {
      if (seq === loadSeqRef.current) {
        const detail = axios.isAxiosError(e) ? e.response?.data?.detail : undefined;
        setLoadError(detail ? formatApiError(detail) : t("profile_load_error"));
        if (queryId || isStudent) {
          setProfile(null);
        }
      }
    } finally {
      if (seq === loadSeqRef.current) {
        setLoadingProfile(false);
        setRetrying(false);
      }
    }
  }, [initialProfile, isAdmin, isStudent, queryId, queryReady, t, user]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const retryLoad = useCallback(() => {
    setRetrying(true);
    setLoadError(null);
    void loadData();
  }, [loadData]);

  const backToMyProfile = useCallback(() => {
    setClearedQueryId(true);
    setProfile(null);
    setLoadError(null);
    setLoadingProfile(isAdmin);
    router.push("/profile");
  }, [isAdmin, router]);

  const patchFile = async (
    field: "passport_file_id" | "iqomah_file_id" | "residency_file_id",
    fileId: string | null,
  ) => {
    try {
      const endpoint = isStudent
        ? "/students/me"
        : profile?.id
          ? `/students/${profile.id}`
          : "/students/me";
      const { data } = await api.patch(endpoint, { [field]: fileId });
      setProfile(data);
      toast.success(t("profile_updated"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  const formatDate = (val?: string | Date | null) => {
    if (!val) return "—";
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toISOString().split("T")[0];
    } catch {
      return String(val);
    }
  };

  const isViewingStudent = isStudent || Boolean(queryId);
  const isInitialLoading =
    !initialProfile && (!queryReady || user === null || (loadingProfile && !loadError));

  // Field values with resilient fallbacks
  const arabicName = profile?.arabicName || profile?.arabic_name || "—";
  const englishName = profile?.englishName || profile?.english_name || profile?.full_name || "—";
  const universityId = profile?.universityId ?? profile?.university_id ?? "—";
  const arrivalDate = formatDate(profile?.arrivalDate ?? profile?.arrival_date);
  const rawProgram = profile?.programStudy || profile?.program_study || profile?.program || "";
  const matchedProgram = programs.find(
    (p) => p.id === rawProgram || p.nameAr === rawProgram || p.nameEn === rawProgram,
  );
  const programStudy = matchedProgram
    ? lang === "ar"
      ? matchedProgram.nameAr || matchedProgram.nameEn
      : matchedProgram.nameEn || matchedProgram.nameAr || "—"
    : rawProgram || "—";
  const academicYear = profile?.academicYear || profile?.academic_year || "—";
  const passportNumber = profile?.passportNumber || profile?.passport_number || "—";
  const passportExpiry = formatDate(profile?.passportExpiry ?? profile?.passport_expiry);
  const iqamahNumber =
    profile?.iqamahNumber ||
    profile?.iqamah_number ||
    profile?.iqomah_number ||
    profile?.residencyNumber ||
    profile?.residency_number ||
    "—";
  const iqamahExpiry = formatDate(
    profile?.iqamahExpiry ??
      profile?.iqamah_expiry ??
      profile?.iqomah_expiry ??
      profile?.residencyExpiry ??
      profile?.residency_expiry,
  );
  const residencyType: ResidencyType =
    (profile?.residencyType || profile?.residency_type) === "STUDENT_VISA"
      ? "STUDENT_VISA"
      : "IQOMAH";
  const residenceStatus: ResidenceStatus =
    (profile?.residenceStatus || profile?.residence_status || "INSIDE_SAKAN").toUpperCase() ===
    "OUTSIDE_SAKAN"
      ? "OUTSIDE_SAKAN"
      : "INSIDE_SAKAN";
  const roomNumber = profile?.roomNumber || profile?.room_number || "—";
  const address = profile?.address || "—";
  const academicStatus: AcademicStatus =
    (profile?.academicStatus || profile?.academic_status || "ACTIVE").toUpperCase() === "ON_LEAVE"
      ? "ON_LEAVE"
      : "ACTIVE";
  const adminNotes = profile?.adminNotes ?? profile?.admin_notes ?? "";

  // The display name reflects the true owner of the profile:
  // - For Admin/Staff on their own profile: ALWAYS currentUser.name
  // - For student or viewing specific student: the student's name
  const displayName = isStudent
    ? lang === "ar"
      ? profile?.arabicName || currentUser?.name
      : profile?.englishName || currentUser?.name
    : queryId && profile
      ? lang === "ar"
        ? profile.arabicName || profile.full_name || "—"
        : profile.englishName || profile.full_name || "—"
      : currentUser?.name || "—";

  // Secondary name in the opposite script so bilingual students see both names cleanly in the hero card
  const secondaryDisplayName = isViewingStudent
    ? lang === "ar"
      ? englishName && englishName !== "—" && englishName !== displayName
        ? englishName
        : null
      : arabicName && arabicName !== "—" && arabicName !== displayName
        ? arabicName
        : null
    : null;

  const displayEmail = queryId ? (profile?.email ?? null) : (currentUser?.email ?? null);
  const displayRole = queryId ? "student" : (currentUser?.role ?? "");

  // Determine if a field is editable for the current user
  const canEditField = (key: keyof ProfileEditSettings) => {
    if (isAdmin || isStaffOrAdmin) return true;
    return Boolean(permissions[key]);
  };

  const EDITABLE_PROFILE_KEYS: (keyof ProfileEditSettings)[] = [
    "allowArabicName",
    "allowEnglishName",
    "allowPhone",
    "allowNationality",
    "allowUniversityId",
    "allowProgramStudy",
    "allowAcademicYear",
    "allowArrivalDate",
    "allowResidenceStatus",
    "allowRoomNumber",
    "allowAddress",
  ];
  const hasAnyEditableProfileField =
    isStaffOrAdmin || EDITABLE_PROFILE_KEYS.some((k) => Boolean(permissions[k]));

  const TOGGLEABLE_PERMISSION_KEYS: (keyof ProfileEditSettings)[] = [
    "allowArabicName",
    "allowEnglishName",
    "allowPhone",
    "allowNationality",
    "allowProgramStudy",
    "allowAcademicYear",
    "allowArrivalDate",
    "allowResidenceStatus",
    "allowRoomNumber",
    "allowAddress",
    "allowDocumentsUpload",
  ];
  const totalPermissionsCount = TOGGLEABLE_PERMISSION_KEYS.length;
  const enabledPermissionsCount = TOGGLEABLE_PERMISSION_KEYS.filter((k) =>
    Boolean(permissionsForm[k]),
  ).length;
  const permissionsDirty = TOGGLEABLE_PERMISSION_KEYS.some(
    (k) => Boolean(permissionsForm[k]) !== Boolean(permissions[k]),
  );
  const resetPermissions = () => {
    setPermissionsForm(permissions);
  };

  // Open Edit Profile Modal for student
  const openEditModal = () => {
    const rawProg = profile?.programStudy || profile?.program_study || profile?.program || "";
    const matched = programs.find(
      (p) => p.id === rawProg || p.nameAr === rawProg || p.nameEn === rawProg,
    );
    const resolvedProg = matched ? matched.nameEn : rawProg;

    setEditForm({
      arabicName: profile?.arabicName || profile?.arabic_name || "",
      englishName: profile?.englishName || profile?.english_name || profile?.full_name || "",
      phone: profile?.phone || "",
      nationality: profile?.nationality || "",
      universityId: String(profile?.universityId ?? profile?.university_id ?? ""),
      programStudy: resolvedProg,
      academicYear: profile?.academicYear || profile?.academic_year || "2026/2027",
      arrivalDate: profile?.arrivalDate ? String(profile.arrivalDate).split("T")[0] : "",
      residenceStatus: residenceStatus,
      roomNumber: profile?.roomNumber || profile?.room_number || "",
      address: profile?.address || "",
      passportNumber: profile?.passportNumber || profile?.passport_number || "",
      passportExpiry: profile?.passportExpiry ? String(profile.passportExpiry).split("T")[0] : "",
      iqamahNumber:
        profile?.iqamahNumber ||
        profile?.iqamah_number ||
        profile?.iqomah_number ||
        profile?.residencyNumber ||
        profile?.residency_number ||
        "",
      iqamahExpiry: profile?.iqamahExpiry
        ? String(profile.iqamahExpiry).split("T")[0]
        : profile?.residencyExpiry
          ? String(profile.residencyExpiry).split("T")[0]
          : "",
    });
    setPhoneError(null);
    setEditModalOpen(true);
  };

  // Submit profile edit — send only permitted profile fields (never document metadata)
  const submitProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);

    let normalizedPhone = editForm.phone.trim();
    if (canEditField("allowPhone") && normalizedPhone) {
      const parsedPhone = normalizeSaudiMobile(normalizedPhone);
      if (!parsedPhone) {
        setPhoneError(t("invalid_saudi_phone"));
        toast.error(t("invalid_saudi_phone"));
        return;
      }
      normalizedPhone = parsedPhone;
    }

    setSavingProfile(true);
    try {
      const payload: Record<string, unknown> = {};
      if (canEditField("allowArabicName")) payload.arabicName = editForm.arabicName;
      if (canEditField("allowEnglishName")) payload.englishName = editForm.englishName;
      if (canEditField("allowPhone")) payload.phone = normalizedPhone;
      if (canEditField("allowNationality")) payload.nationality = editForm.nationality;
      if (canEditField("allowUniversityId")) payload.universityId = editForm.universityId;
      if (canEditField("allowProgramStudy")) {
        payload.programStudy = editForm.programStudy;
      }
      if (canEditField("allowAcademicYear")) payload.academicYear = editForm.academicYear;
      if (canEditField("allowArrivalDate")) payload.arrivalDate = editForm.arrivalDate || null;
      if (canEditField("allowResidenceStatus")) {
        payload.residenceStatus = editForm.residenceStatus;
      }
      if (editForm.residenceStatus === "INSIDE_SAKAN" && canEditField("allowRoomNumber")) {
        payload.roomNumber = editForm.roomNumber;
      }
      if (editForm.residenceStatus === "OUTSIDE_SAKAN" && canEditField("allowAddress")) {
        payload.address = editForm.address;
      }

      let updatedData: ProfileData;
      if (isStudent) {
        const { data } = await api.patch("/students/me", payload);
        updatedData = data;
        if (canEditField("allowEnglishName")) {
          void reload();
        }
      } else if (profile?.id) {
        const { data } = await api.patch(`/students/${profile.id}`, payload);
        updatedData = data;
      } else {
        const { data } = await api.patch("/students/me", payload);
        updatedData = data;
      }

      setProfile((prev) => ({ ...prev, ...updatedData }));
      toast.success(t("profile_updated"));
      setEditModalOpen(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingProfile(false);
    }
  };

  // Open Edit Account Modal for Admin/Staff
  const openAccountModal = () => {
    setAccountForm({
      name: currentUser?.name || "",
      currentPassword: "",
      password: "",
    });
    setAccountModalOpen(true);
  };

  const submitAccountEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSavingAccount(true);
    try {
      const payload: { name: string; currentPassword?: string; password?: string } = {
        name: accountForm.name,
      };
      if (accountForm.password) {
        payload.password = accountForm.password;
        payload.currentPassword = accountForm.currentPassword;
      }
      await api.patch(`/staff/${currentUser.id}`, payload);
      await reload();
      toast.success(t("profile_account_updated"));
      setAccountModalOpen(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingAccount(false);
    }
  };

  // Submit Admin Permissions
  const submitPermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPermissions(true);
    try {
      const { data } = await api.patch("/settings/profile-permissions", permissionsForm);
      setPermissions(data);
      setPermissionsForm(data);
      toast.success(t("settings_saved"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingPermissions(false);
    }
  };

  const toggleAllPermissions = (value: boolean) => {
    setPermissionsForm({
      allowArabicName: value,
      allowEnglishName: value,
      allowPhone: value,
      allowNationality: value,
      allowUniversityId: false,
      allowProgramStudy: value,
      allowAcademicYear: value,
      allowArrivalDate: value,
      allowResidenceStatus: value,
      allowRoomNumber: value,
      allowAddress: value,
      allowPassportInfo: false,
      allowIqamahInfo: false,
      allowDocumentsUpload: value,
    });
  };

  return {
    initialProfile,
    user,
    reload,
    t,
    lang,
    router,
    profile,
    setProfile,
    currentUser,
    userRole,
    isStudent,
    isStaffOrAdmin,
    isAdmin,
    queryId,
    isInitialLoading,
    loadError,
    retrying,
    retryLoad,
    backToMyProfile,
    permissions,
    setPermissions,
    permissionsForm,
    setPermissionsForm,
    savingPermissions,
    setSavingPermissions,
    accountModalOpen,
    setAccountModalOpen,
    accountForm,
    setAccountForm,
    savingAccount,
    setSavingAccount,
    editModalOpen,
    setEditModalOpen,
    editForm,
    setEditForm,
    savingProfile,
    setSavingProfile,
    phoneError,
    setPhoneError,
    programs,
    setPrograms,
    patchFile,
    formatDate,
    isViewingStudent,
    arabicName,
    englishName,
    universityId,
    arrivalDate,
    rawProgram,
    matchedProgram,
    programStudy,
    academicYear,
    passportNumber,
    passportExpiry,
    iqamahNumber,
    iqamahExpiry,
    residencyType,
    residenceStatus,
    roomNumber,
    address,
    academicStatus,
    adminNotes,
    displayName,
    secondaryDisplayName,
    displayEmail,
    displayRole,
    canEditField,
    hasAnyEditableProfileField,
    enabledPermissionsCount,
    totalPermissionsCount,
    permissionsDirty,
    resetPermissions,
    openEditModal,
    submitProfileEdit,
    openAccountModal,
    submitAccountEdit,
    submitPermissions,
    toggleAllPermissions,
  };
}

export type ProfilePageState = ReturnType<typeof useProfilePage>;
