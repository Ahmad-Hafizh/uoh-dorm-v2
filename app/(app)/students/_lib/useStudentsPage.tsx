import axios from "axios";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { getCountryLabel } from "@/constants/countries";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  ResidenceStatus,
  AcademicStatus,
  SortField,
  SortOrder,
  Student,
  StudyProgram,
  StudentFormData,
} from "./types";
import { studentFormSchema, EMPTY_FORM } from "./constants";
import { customZodResolver } from "./utils";
import { formatSaudiPhoneForWA } from "@/lib/phone";
import {
  getExpiryInfo,
  getStudentDisplayName,
  isStudentDocumentExpiringSoon,
} from "./expiry";
import {
  DEFAULT_SYSTEM_SETTINGS,
  type SystemSettingData,
} from "@/lib/print-settings";

export function useStudentsPage() {
  const { t, lang } = useI18n();
  const { user, hasScope, hasAnyScope } = useAuth();
  const roleUpper = user ? String(user.role).toUpperCase() : "";
  const currentUserId = user && typeof user === "object" ? user.id : null;
  const isAdmin = roleUpper === "ADMIN";
  const isAdminOrStaff = hasScope("students:read_basic");
  const canManageStudents = hasScope("students:manage");
  const canExportStudents = hasScope("students:export");
  const canReadSensitive = hasScope("students:read_sensitive");
  const canViewSchedule = hasAnyScope(["transport:read", "transport:manage"]);
  const canDormSettings = hasScope("settings:dorm_manage");
  const canDelete = isAdmin;
  const [rows, setRows] = useState<Student[]>([]);
  // true once the first load attempt finished; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [residenceFilter, setResidenceFilter] = useState<"all" | ResidenceStatus>("all");
  const [programFilter, setProgramFilter] = useState("all");
  const [nationalityFilter, setNationalityFilter] = useState("all");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  // React Hook Form for Add / Edit Student
  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<StudentFormData>({
    resolver: customZodResolver(studentFormSchema),
    defaultValues: EMPTY_FORM,
  });
  const watchedResidencyNumber = watch("residency_number");
  const watchedResidenceStatus = watch("residenceStatus");
  // Real-time auto-detect residency_type based on first digit of residency_number
  useEffect(() => {
    if (!watchedResidencyNumber) return;
    if (watchedResidencyNumber.startsWith("2")) {
      setValue("residency_type", "IQOMAH", { shouldValidate: false });
    } else if (watchedResidencyNumber.startsWith("3") || watchedResidencyNumber.startsWith("4")) {
      setValue("residency_type", "STUDENT_VISA", { shouldValidate: false });
    }
  }, [watchedResidencyNumber, setValue]);
  // Quick residence status change modal
  const [residenceModalOpen, setResidenceModalOpen] = useState(false);
  const [selectedStudentForResidence, setSelectedStudentForResidence] = useState<Student | null>(
    null,
  );
  const [residenceFormStatus, setResidenceFormStatus] = useState<ResidenceStatus>("INSIDE_SAKAN");
  const [residenceFormRoom, setResidenceFormRoom] = useState("");
  const [residenceFormAddress, setResidenceFormAddress] = useState("");
  const [savingResidence, setSavingResidence] = useState(false);
  // Study Programs State & Admin Management
  const [programs, setPrograms] = useState<StudyProgram[]>([]);
  const [programsModalOpen, setProgramsModalOpen] = useState(false);
  const [programFormOpen, setProgramFormOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<StudyProgram | null>(null);
  const [programForm, setProgramForm] = useState({ nameAr: "", nameEn: "" });
  const [savingProgram, setSavingProgram] = useState(false);
  const [programSearch, setProgramSearch] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: "student"; student: Student }
    | { kind: "program"; program: StudyProgram }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<Student | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  // Selection, Bulk Actions, Quick-View Drawer & Table Print Builder
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [quickViewStudentId, setQuickViewStudentId] = useState<string | null>(null);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [printBuilderOpen, setPrintBuilderOpen] = useState(false);
  const [printSettingsOpen, setPrintSettingsOpen] = useState(false);
  const [printBuilderScope, setPrintBuilderScope] = useState<
    "selected" | "filtered" | "all" | undefined
  >(undefined);
  const [systemSettings, setSystemSettings] = useState<SystemSettingData>(
    DEFAULT_SYSTEM_SETTINGS,
  );
  const reloadPrograms = async () => {
    try {
      const { data } = await api.get("/programs");
      setPrograms(Array.isArray(data) ? data : []);
    } catch {}
  };
  const load = async (isRetry = false) => {
    if (isRetry) setRetrying(true);
    try {
      const [{ data: studentsData }, { data: programsData }, { data: settingsData }] =
        await Promise.all([
          api.get("/students"),
          api.get("/programs").catch(() => ({ data: [] })),
          api.get("/settings/system").catch(() => ({ data: null })),
        ]);
      setRows(studentsData);
      setLoadError(null);
      setPrograms(Array.isArray(programsData) ? programsData : []);
      if (settingsData && typeof settingsData === "object") {
        setSystemSettings((prev) => ({ ...prev, ...settingsData }));
      }
    } catch (e) {
      const msg = formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined);
      if (!loaded || isRetry) {
        setLoadError(msg);
      } else {
        toast.error(msg);
      }
    } finally {
      setLoaded(true);
      if (isRetry) setRetrying(false);
    }
  };
  const retryLoad = () => {
    void load(true);
  };
  useEffect(() => {
    load();
  }, []);
  const openNewProgram = () => {
    setEditingProgram(null);
    setProgramForm({ nameAr: "", nameEn: "" });
    setProgramFormOpen(true);
  };
  const openEditProgram = (prog: StudyProgram) => {
    setEditingProgram(prog);
    setProgramForm({ nameAr: prog.nameAr ?? "", nameEn: prog.nameEn ?? "" });
    setProgramFormOpen(true);
  };
  const saveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programForm.nameAr.trim() || !programForm.nameEn.trim()) {
      toast.error(t("students_program_names_required"));
      return;
    }
    setSavingProgram(true);
    try {
      const payload = {
        nameAr: programForm.nameAr.trim(),
        nameEn: programForm.nameEn.trim(),
      };
      if (editingProgram) {
        await api.patch(`/programs/${editingProgram.id}`, payload);
        toast.success(t("program_updated"));
      } else {
        await api.post("/programs", payload);
        toast.success(t("program_added"));
      }
      setProgramFormOpen(false);
      setEditingProgram(null);
      setProgramForm({ nameAr: "", nameEn: "" });
      await reloadPrograms();
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setSavingProgram(false);
    }
  };
  const deleteProgram = (prog: StudyProgram) => {
    setConfirmTarget({ kind: "program", program: prog });
  };
  const getProgramDisplay = (val?: string) => {
    if (!val) return "—";
    const found = programs.find((p) => p.id === val || p.nameAr === val || p.nameEn === val);
    if (!found) return val;
    return lang === "ar" ? found.nameAr || found.nameEn : found.nameEn || found.nameAr || val;
  };
  const openNew = () => {
    setEditing(null);
    reset({
      ...EMPTY_FORM,
    });
    setOpen(true);
  };
  const openEdit = (r: Student) => {
    setEditing(r);
    const rawProg = r.programStudy || r.program || "";
    const matched = programs.find(
      (p) => p.id === rawProg || p.nameAr === rawProg || p.nameEn === rawProg,
    );
    const resolvedProgram = matched ? matched.nameEn : rawProg;

    const resNumber = r.residency_number || r.iqomah_number || "";
    const resType =
      r.residency_type ||
      (resNumber.startsWith("3") || resNumber.startsWith("4") ? "STUDENT_VISA" : "IQOMAH");

    reset({
      email: r.email || "",
      password: "",
      arabicName: r.arabicName || r.full_name || "",
      englishName: r.englishName || r.full_name || "",
      universityId: String(r.universityId || ""),
      arrivalDate: r.arrivalDate ? String(r.arrivalDate).split("T")[0] : "",
      programStudy: resolvedProgram,
      academicYear: r.academicYear || r.academic_year || "",
      residenceStatus: r.residenceStatus || "INSIDE_SAKAN",
      room_number: r.room_number || "",
      address: r.address || "",
      academicStatus: r.academicStatus || "ACTIVE",
      adminNotes: r.adminNotes || "",
      nationality: r.nationality || "",
      passport_number: r.passport_number || "",
      passport_issue_date: r.passport_issue_date ? String(r.passport_issue_date).split("T")[0] : "",
      passport_expiry: r.passport_expiry ? String(r.passport_expiry).split("T")[0] : "",
      passport_issuing_office: r.passport_issuing_office || "",
      residency_number: resNumber,
      residency_expiry: r.residency_expiry
        ? String(r.residency_expiry).split("T")[0]
        : r.iqomah_expiry
          ? String(r.iqomah_expiry).split("T")[0]
          : "",
      residency_type: resType,
      university_card_issue_date: r.university_card_issue_date
        ? String(r.university_card_issue_date).split("T")[0]
        : "",
      university_card_expiry: r.university_card_expiry
        ? String(r.university_card_expiry).split("T")[0]
        : "",
      phone: r.phone || "",
      passport_file_id: r.passport_file_id || null,
      residency_file_id: r.residency_file_id || r.iqomah_file_id || null,
    });
    setOpen(true);
  };
  const onFormSubmit = async (data: StudentFormData) => {
    setSaving(true);
    try {
      // Auto-infer residency_type secara otomatis sebelum submit berdasarkan residency_number
      let inferredType: "IQOMAH" | "STUDENT_VISA" = "IQOMAH";
      if (data.residency_number.startsWith("2")) {
        inferredType = "IQOMAH";
      } else if (data.residency_number.startsWith("3") || data.residency_number.startsWith("4")) {
        inferredType = "STUDENT_VISA";
      }

      const payload = {
        ...data,
        residency_type: inferredType,
        full_name: data.englishName || data.arabicName,
        program: data.programStudy,
        academic_year: data.academicYear,
        // sync backward compatibility
        iqomah_number: data.residency_number,
        iqomah_expiry: data.residency_expiry,
        iqomah_file_id: data.residency_file_id,
      };

      if (editing) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password, ...updates } = payload;
        await api.patch(`/students/${editing.id}`, { ...updates, email: data.email?.trim() || null });
        toast.success(t("students_updated_toast"));
      } else {
        await api.post("/students", {
          email: data.email.trim(),
          arabicName: data.arabicName,
          englishName: data.englishName,
          universityId: data.universityId,
          nationality: data.nationality,
          phone: data.phone,
          passportNumber: data.passport_number,
          passportIssueDate: data.passport_issue_date || null,
          passportExpiry: data.passport_expiry || null,
          passportIssuingOffice: data.passport_issuing_office || null,
          passportFileUrl: data.passport_file_id || null,
          residencyNumber: data.residency_number,
          residencyExpiry: data.residency_expiry || null,
          residencyFileUrl: data.residency_file_id || null,
          universityCardIssueDate: data.university_card_issue_date || null,
          universityCardExpiry: data.university_card_expiry || null,
          arrivalDate: data.arrivalDate || null,
          residenceStatus: data.residenceStatus,
          roomNumber: data.residenceStatus === "INSIDE_SAKAN" ? data.room_number || null : null,
          address: data.residenceStatus === "OUTSIDE_SAKAN" ? data.address || null : null,
          programStudy: data.programStudy || null,
          academicYear: data.academicYear || null,
          academicStatus: data.academicStatus,
          password: data.password || null,
        });
        const initial = data.password
          ? null
          : data.universityId.trim().replace(/^[Ss]/, "");
        toast.success(
          t("students_created_toast"),
          initial
            ? {
                description: t("students_created_initial_password_desc").replace(
                  "{password}",
                  initial,
                ),
              }
            : undefined,
        );
      }
      setOpen(false);
      load();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  const del = (id: string) => {
    const target = rows.find((r) => r.id === id);
    if (!target) return;
    setConfirmTarget({ kind: "student", student: target });
  };
  const executeConfirmDelete = async () => {
    if (!confirmTarget) return;
    setConfirmLoading(true);
    try {
      if (confirmTarget.kind === "student") {
        await api.delete(`/students/${encodeURIComponent(confirmTarget.student.id)}`);
        toast.success(t("students_deleted_toast"));
        const deletedId = confirmTarget.student.id;
        setSelectedIds((prev) => {
          if (!prev.has(deletedId)) return prev;
          const next = new Set(prev);
          next.delete(deletedId);
          return next;
        });
        if (quickViewStudentId === deletedId) setQuickViewStudentId(null);
        setConfirmTarget(null);
        load();
      } else {
        await api.delete(`/programs/${confirmTarget.program.id}`);
        toast.success(t("program_deleted"));
        setConfirmTarget(null);
        await reloadPrograms();
      }
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setConfirmLoading(false);
    }
  };
  const openResetPassword = (student: Student) => {
    if (!isAdmin) return;
    setResetPasswordTarget(student);
  };
  const executeResetPassword = async () => {
    if (!resetPasswordTarget || resettingPassword) return;
    setResettingPassword(true);
    try {
      const { data } = await api.post<{
        ok: boolean;
        studentId: string;
        universityId: string;
        sessionsRevoked: number;
      }>(`/students/${encodeURIComponent(resetPasswordTarget.id)}/reset-password`);
      toast.success(
        t("reset_student_password_success").replace("{id}", data.universityId),
      );
      setResetPasswordTarget(null);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setResettingPassword(false);
    }
  };
  // Quick change academic status
  const updateAcademicStatus = async (student: Student, newStatus: AcademicStatus) => {
    try {
      await api.patch(`/students/${student.id}`, { academicStatus: newStatus });
      setRows((prev) =>
        prev.map((r) => (r.id === student.id ? { ...r, academicStatus: newStatus } : r)),
      );
      toast.success(
        t("students_academic_status_updated").replace(
          "{status}",
          newStatus === "ACTIVE" ? t("status_active") : t("status_on_leave"),
        ),
      );
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  // Quick change residence status modal
  const openResidenceModal = (student: Student) => {
    setSelectedStudentForResidence(student);
    setResidenceFormStatus(student.residenceStatus || "INSIDE_SAKAN");
    setResidenceFormRoom(student.room_number || "");
    setResidenceFormAddress(student.address || "");
    setResidenceModalOpen(true);
  };
  const saveResidenceStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForResidence) return;
    setSavingResidence(true);
    try {
      const updates = {
        residenceStatus: residenceFormStatus,
        room_number: residenceFormStatus === "INSIDE_SAKAN" ? residenceFormRoom : null,
        address: residenceFormStatus === "OUTSIDE_SAKAN" ? residenceFormAddress : null,
      };
      await api.patch(`/students/${selectedStudentForResidence.id}`, updates);
      setRows((prev) =>
        prev.map((r) => (r.id === selectedStudentForResidence.id ? { ...r, ...updates } : r)),
      );
      toast.success(
        t("students_residence_status_updated").replace(
          "{status}",
          residenceFormStatus === "INSIDE_SAKAN" ? t("inside_sakan") : t("outside_sakan"),
        ),
      );
      setResidenceModalOpen(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingResidence(false);
    }
  };
  const searchLower = search.toLowerCase();
  const bySearch = rows.filter((r) => {
    const arabic = r.arabicName || "";
    const english = r.englishName || "";
    const full = r.full_name || "";
    const univId = String(r.universityId || "");
    const nat = r.nationality || "";
    const room = r.room_number || "";
    const addr = r.address || "";
    const residency = r.residency_number || "";
    const pass = r.passport_number || "";
    return (
      arabic +
      " " +
      english +
      " " +
      full +
      " " +
      univId +
      " " +
      nat +
      " " +
      room +
      " " +
      addr +
      " " +
      residency +
      " " +
      pass
    )
      .toLowerCase()
      .includes(searchLower);
  });
  const counts = {
    all: bySearch.length,
    active: bySearch.filter((r) => (r.academicStatus || "ACTIVE") === "ACTIVE").length,
    on_leave: bySearch.filter((r) => r.academicStatus === "ON_LEAVE").length,
    inside_sakan: bySearch.filter((r) => (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN")
      .length,
    outside_sakan: bySearch.filter((r) => r.residenceStatus === "OUTSIDE_SAKAN").length,
    missing_passport: bySearch.filter((r) => !r.passport_file_id).length,
    missing_iqomah: bySearch.filter((r) => !r.residency_file_id).length,
    missing_any: bySearch.filter((r) => !r.passport_file_id || !r.residency_file_id).length,
    expiring_soon: bySearch.filter((r) => isStudentDocumentExpiringSoon(r)).length,
  };

  const kpiStats = (() => {
    let insideDorm = 0;
    let outsideDorm = 0;
    let active = 0;
    let onLeave = 0;
    let expired = 0;
    let expiringWithin60d = 0;
    const nationalitySet = new Set<string>();

    for (const r of rows) {
      if ((r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN") insideDorm++;
      else outsideDorm++;

      if (r.academicStatus === "ON_LEAVE") onLeave++;
      else active++;

      if (r.nationality) nationalitySet.add(r.nationality);

      const resExp = getExpiryInfo(r.residency_expiry || r.iqomah_expiry);
      const passExp = getExpiryInfo(r.passport_expiry);
      const isExpired = resExp.level === "expired" || passExp.level === "expired";
      if (isExpired) {
        expired++;
      } else if (isStudentDocumentExpiringSoon(r)) {
        expiringWithin60d++;
      }
    }

    return {
      total: rows.length,
      insideDorm,
      outsideDorm,
      active,
      onLeave,
      expired,
      expiringWithin60d,
      expiringTotal: expired + expiringWithin60d,
      programsCount: programs.length,
      nationalitiesCount: nationalitySet.size,
    };
  })();

  const distinctNationalities = Array.from(
    new Set(rows.map((r) => r.nationality).filter(Boolean)),
  ).sort((a, b) =>
    (getCountryLabel(a, lang) || a).localeCompare(getCountryLabel(b, lang) || b, lang),
  );

  const filtered = bySearch.filter((r) => {
    if (tab === "active" && (r.academicStatus || "ACTIVE") !== "ACTIVE") return false;
    if (tab === "on_leave" && r.academicStatus !== "ON_LEAVE") return false;
    if (tab === "inside_sakan" && (r.residenceStatus || "INSIDE_SAKAN") !== "INSIDE_SAKAN")
      return false;
    if (tab === "outside_sakan" && r.residenceStatus !== "OUTSIDE_SAKAN") return false;
    if (tab === "missing_passport" && r.passport_file_id) return false;
    if (tab === "missing_iqomah" && r.residency_file_id) return false;
    if (tab === "missing_any" && r.passport_file_id && r.residency_file_id) return false;
    if (tab === "expiring_soon" && !isStudentDocumentExpiringSoon(r)) return false;

    if (residenceFilter !== "all" && (r.residenceStatus || "INSIDE_SAKAN") !== residenceFilter) {
      return false;
    }

    if (programFilter !== "all") {
      const rawProg = r.programStudy || r.program || "";
      const matched = programs.find(
        (p) => p.id === rawProg || p.nameAr === rawProg || p.nameEn === rawProg,
      );
      const normalizedProg = matched ? matched.nameEn : rawProg;
      if (normalizedProg !== programFilter && rawProg !== programFilter) return false;
    }

    if (nationalityFilter !== "all" && r.nationality !== nationalityFilter) {
      return false;
    }

    return true;
  });

  const activeFilterCount =
    (tab !== "all" ? 1 : 0) +
    (residenceFilter !== "all" ? 1 : 0) +
    (programFilter !== "all" ? 1 : 0) +
    (nationalityFilter !== "all" ? 1 : 0);

  const clearAllFilters = () => {
    setSearch("");
    setTab("all");
    setResidenceFilter("all");
    setProgramFilter("all");
    setNationalityFilter("all");
  };

  const resetPopoverFilters = () => {
    setTab("all");
    setResidenceFilter("all");
    setProgramFilter("all");
    setNationalityFilter("all");
  };

  const toggleKpiFilter = (target: "all" | "active" | "expiring_soon") => {
    if (target === "all") {
      clearAllFilters();
      return;
    }
    setTab((prev) => (prev === target ? "all" : target));
  };
  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };
  const sorted = [...filtered].sort((a, b) => {
    let valA = "";
    let valB = "";

    switch (sortField) {
      case "name":
        valA = (lang === "ar" ? a.arabicName || a.full_name : a.englishName || a.full_name) || "";
        valB = (lang === "ar" ? b.arabicName || b.full_name : b.englishName || b.full_name) || "";
        break;
      case "universityId":
        valA = String(a.universityId || "");
        valB = String(b.universityId || "");
        break;
      case "nationality":
        valA = getCountryLabel(a.nationality, lang) || a.nationality || "";
        valB = getCountryLabel(b.nationality, lang) || b.nationality || "";
        break;
      case "academicStatus":
        valA = a.academicStatus || "ACTIVE";
        valB = b.academicStatus || "ACTIVE";
        break;
      case "residenceStatus":
        valA = (a.residenceStatus || "INSIDE_SAKAN") + (a.room_number || a.address || "");
        valB = (b.residenceStatus || "INSIDE_SAKAN") + (b.room_number || b.address || "");
        break;
      case "program":
        valA = getProgramDisplay(a.programStudy || a.program);
        valB = getProgramDisplay(b.programStudy || b.program);
        break;
      case "residency_expiry":
        valA = a.residency_expiry || "";
        valB = b.residency_expiry || "";
        break;
    }

    const comparison = valA.localeCompare(valB, lang, {
      numeric: true,
      sensitivity: "base",
    });
    return sortOrder === "asc" ? comparison : -comparison;
  });
  const visibleIds = sorted.map((s) => s.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected =
    visibleIds.some((id) => selectedIds.has(id)) && !allVisibleSelected;

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const openPrintBuilder = (scope?: "selected" | "filtered" | "all") => {
    setPrintBuilderScope(scope);
    setPrintBuilderOpen(true);
  };

  const copyToClipboard = async (text: string, successMsg: string, emptyMsg?: string) => {
    if (!text.trim()) {
      toast.error(emptyMsg || t("no_data"));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMsg);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      toast.success(successMsg);
    }
  };

  const handleCopySinglePhone = (phone?: string) => {
    const trimmed = (phone || "").trim();
    if (!trimmed) {
      toast.error(t("no_phone_number"));
      return;
    }
    void copyToClipboard(trimmed, t("phone_copied_toast"), t("no_phone_number"));
  };

  const getSelectedStudents = (): Student[] => {
    const inSorted = sorted.filter((r) => selectedIds.has(r.id));
    const seen = new Set(inSorted.map((r) => r.id));
    const rest = rows.filter((r) => selectedIds.has(r.id) && !seen.has(r.id));
    return [...inSorted, ...rest];
  };

  const handleCopyWAGroupList = () => {
    const list = getSelectedStudents();
    if (list.length === 0) {
      toast.error(t("no_data"));
      return;
    }
    const lines = list.map((s, idx) => {
      const name = getStudentDisplayName(s, lang);
      const isInside = (s.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
      const locationLabel = isInside
        ? s.room_number
          ? `${t("room")} ${s.room_number}`
          : t("inside_sakan")
        : t("outside_sakan");
      return `${idx + 1}. ${name} — ${locationLabel}`;
    });
    const successMsg = t("wa_group_list_copied").replace("{count}", String(list.length));
    void copyToClipboard(lines.join("\n"), successMsg);
  };

  const handleCopySelectedPhones = () => {
    const list = getSelectedStudents();
    const seen = new Set<string>();
    const validPhones: string[] = [];
    for (const s of list) {
      const trimmed = (s.phone || "").trim();
      if (!trimmed || !formatSaudiPhoneForWA(trimmed)) continue;
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        validPhones.push(trimmed);
      }
    }
    const successMsg = t("numbers_copied_toast").replace("{count}", String(validPhones.length));
    void copyToClipboard(validPhones.join("\n"), successMsg, t("no_phones_to_copy"));
  };

  const handleBulkUpdateStatus = async (payload: {
    residenceStatus?: ResidenceStatus;
    academicStatus?: AcademicStatus;
  }) => {
    const targets = getSelectedStudents();
    if (targets.length === 0 || bulkUpdating) return;
    setBulkUpdating(true);
    try {
      const succeededIds = new Set<string>();
      for (const s of targets) {
        try {
          await api.patch(`/students/${encodeURIComponent(s.id)}`, payload);
          succeededIds.add(s.id);
        } catch {
          // continue updating remaining selected students
        }
      }

      if (succeededIds.size > 0) {
        setRows((prev) =>
          prev.map((r) => (succeededIds.has(r.id) ? { ...r, ...payload } : r)),
        );
      }

      if (succeededIds.size === targets.length) {
        toast.success(
          t("bulk_status_updated").replace("{count}", String(succeededIds.size)),
        );
      } else if (succeededIds.size > 0) {
        toast.warning(
          t("bulk_status_partial_error")
            .replace("{success}", String(succeededIds.size))
            .replace("{total}", String(targets.length)),
        );
      } else {
        toast.error(formatApiError(undefined));
      }
    } finally {
      setBulkUpdating(false);
    }
  };

  const quickViewStudent = quickViewStudentId
    ? rows.find((r) => r.id === quickViewStudentId) ?? null
    : null;

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
    t,
    lang,
    user,
    rows,
    setRows,
    search,
    setSearch,
    tab,
    setTab,
    residenceFilter,
    setResidenceFilter,
    programFilter,
    setProgramFilter,
    nationalityFilter,
    setNationalityFilter,
    importModalOpen,
    setImportModalOpen,
    kpiStats,
    distinctNationalities,
    activeFilterCount,
    clearAllFilters,
    resetPopoverFilters,
    toggleKpiFilter,
    sortField,
    setSortField,
    sortOrder,
    setSortOrder,
    open,
    setOpen,
    editing,
    setEditing,
    saving,
    setSaving,
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    errors,
    watchedResidencyNumber,
    watchedResidenceStatus,
    residenceModalOpen,
    setResidenceModalOpen,
    selectedStudentForResidence,
    setSelectedStudentForResidence,
    residenceFormStatus,
    setResidenceFormStatus,
    residenceFormRoom,
    setResidenceFormRoom,
    residenceFormAddress,
    setResidenceFormAddress,
    savingResidence,
    setSavingResidence,
    programs,
    setPrograms,
    programsModalOpen,
    setProgramsModalOpen,
    programFormOpen,
    setProgramFormOpen,
    editingProgram,
    setEditingProgram,
    programForm,
    setProgramForm,
    savingProgram,
    setSavingProgram,
    programSearch,
    setProgramSearch,
    reloadPrograms,
    load,
    openNewProgram,
    openEditProgram,
    saveProgram,
    deleteProgram,
    getProgramDisplay,
    openNew,
    openEdit,
    onFormSubmit,
    del,
    confirmTarget,
    setConfirmTarget,
    confirmLoading,
    executeConfirmDelete,
    resetPasswordTarget,
    setResetPasswordTarget,
    resettingPassword,
    openResetPassword,
    executeResetPassword,
    updateAcademicStatus,
    openResidenceModal,
    saveResidenceStatus,
    searchLower,
    bySearch,
    counts,
    filtered,
    toggleSort,
    sorted,
    isAdmin,
    isAdminOrStaff,
    canManageStudents,
    canExportStudents,
    canReadSensitive,
    canViewSchedule,
    canDormSettings,
    currentUserId,
    canDelete,
    selectedIds,
    allVisibleSelected,
    someVisibleSelected,
    toggleSelectRow,
    toggleSelectAllVisible,
    clearSelection,
    quickViewStudentId,
    setQuickViewStudentId,
    quickViewStudent,
    bulkUpdating,
    handleCopySinglePhone,
    handleCopyWAGroupList,
    handleCopySelectedPhones,
    handleBulkUpdateStatus,
    printBuilderOpen,
    setPrintBuilderOpen,
    printSettingsOpen,
    setPrintSettingsOpen,
    printBuilderScope,
    openPrintBuilder,
    systemSettings,
    setSystemSettings,
  };
}

export type StudentsPageState = ReturnType<typeof useStudentsPage>;
