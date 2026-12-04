import axios from "axios";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatApiError } from "@/lib/api";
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
  const [queryId, setQueryId] = useState<string | null>(null);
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
  const [programs, setPrograms] = useState<
    { id: string; nameEn: string; nameAr: string | null; active?: boolean }[]
  >([]);
  // Read URL query parameter safely on client
  useEffect(() => {
    const qId =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null;
    setQueryId(qId);
  }, []);
  // Load permissions and profile
  useEffect(() => {
    // Load edit permissions
    api
      .get("/settings/profile-permissions")
      .then((r) => {
        if (r.data) {
          setPermissions(r.data);
          setPermissionsForm(r.data);
        }
      })
      .catch(() => {});

    // Load study programs
    api
      .get("/programs")
      .then((r) => {
        if (Array.isArray(r.data)) setPrograms(r.data);
      })
      .catch(() => {});

    if (initialProfile) {
      setProfile(initialProfile);
      return;
    }

    if (isStudent) {
      // Student loads their own student profile
      api
        .get("/students/me")
        .then((r) => setProfile(r.data))
        .catch(() => {});
    } else if (queryId) {
      // Staff or Admin inspecting a specific student
      api
        .get(`/students/${encodeURIComponent(queryId)}`)
        .then((r) => setProfile(r.data))
        .catch(() => {});
    } else {
      // Staff or Admin viewing their own account profile:
      // DO NOT load any student profile! Keep profile null.
      setProfile(null);
    }
  }, [user, isStudent, queryId, initialProfile]);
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
      toast.success(t("save") + " ✓");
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
  const isViewingStudent = isStudent || Boolean(queryId && profile);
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
  // - For Admin/Staff on their own profile: ALWAYS currentUser.name (e.g. "Demo Admin")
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
  // Determine if a field is editable for the current user
  const canEditField = (key: keyof ProfileEditSettings) => {
    if (isAdmin || isStaffOrAdmin) return true;
    return Boolean(permissions[key]);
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
    setEditModalOpen(true);
  };
  // Submit profile edit
  const submitProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload: Record<string, unknown> = {
        arabicName: editForm.arabicName,
        englishName: editForm.englishName,
        phone: editForm.phone,
        nationality: editForm.nationality,
        universityId: editForm.universityId,
        programStudy: editForm.programStudy,
        program: editForm.programStudy,
        academicYear: editForm.academicYear,
        academic_year: editForm.academicYear,
        arrivalDate: editForm.arrivalDate || null,
        residenceStatus: editForm.residenceStatus,
        roomNumber: editForm.residenceStatus === "INSIDE_SAKAN" ? editForm.roomNumber : null,
        room_number: editForm.residenceStatus === "INSIDE_SAKAN" ? editForm.roomNumber : null,
        address: editForm.residenceStatus === "OUTSIDE_SAKAN" ? editForm.address : null,
        passportNumber: editForm.passportNumber,
        passport_number: editForm.passportNumber,
        passportExpiry: editForm.passportExpiry || null,
        passport_expiry: editForm.passportExpiry || null,
        iqamahNumber: editForm.iqamahNumber,
        iqamah_number: editForm.iqamahNumber,
        iqomah_number: editForm.iqamahNumber,
        iqamahExpiry: editForm.iqamahExpiry || null,
        iqamah_expiry: editForm.iqamahExpiry || null,
        iqomah_expiry: editForm.iqamahExpiry || null,
        // New canonical field names
        residencyNumber: editForm.iqamahNumber,
        residency_number: editForm.iqamahNumber,
        residencyExpiry: editForm.iqamahExpiry || null,
        residency_expiry: editForm.iqamahExpiry || null,
        full_name: editForm.englishName || editForm.arabicName,
      };

      let updatedData: ProfileData;
      if (isStudent) {
        const { data } = await api.patch("/students/me", payload);
        updatedData = data;
      } else if (profile?.id) {
        const { data } = await api.patch(`/students/${profile.id}`, payload);
        updatedData = data;
      } else {
        const { data } = await api.patch("/students/me", payload);
        updatedData = data;
      }

      setProfile((prev) => ({ ...prev, ...updatedData }));
      toast.success(lang === "ar" ? "تم تحديث بيانات الملف الشخصي بنجاح" : t("profile_updated"));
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
      toast.success(
        lang === "ar" ? "تم تحديث بيانات الحساب بنجاح" : "Account updated successfully",
      );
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
      toast.success(lang === "ar" ? "تم حفظ إعدادات الصلاحيات بنجاح" : t("settings_saved"));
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
    setQueryId,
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
    canEditField,
    openEditModal,
    submitProfileEdit,
    openAccountModal,
    submitAccountEdit,
    submitPermissions,
    toggleAllPermissions,
  };
}

export type ProfilePageState = ReturnType<typeof useProfilePage>;
