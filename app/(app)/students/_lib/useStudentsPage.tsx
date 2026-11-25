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

export function useStudentsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [rows, setRows] = useState<Student[]>([]);
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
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
  const [programForm, setProgramForm] = useState({ name_ar: "", name_en: "" });
  const [savingProgram, setSavingProgram] = useState(false);
  const [programSearch, setProgramSearch] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: "student"; student: Student }
    | { kind: "program"; program: StudyProgram }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const reloadPrograms = async () => {
    try {
      const { data } = await api.get("/programs");
      setPrograms(Array.isArray(data) ? data : []);
    } catch {}
  };
  const load = async () => {
    try {
      const [{ data: studentsData }, { data: programsData }] = await Promise.all([
        api.get("/students"),
        api.get("/programs").catch(() => ({ data: [] })),
      ]);
      setRows(studentsData);
      setLoaded(true);
      setPrograms(Array.isArray(programsData) ? programsData : []);
    } catch (e) {
      if (loaded)
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  useEffect(() => {
    load();
  }, []);
  const openNewProgram = () => {
    setEditingProgram(null);
    setProgramForm({ name_ar: "", name_en: "" });
    setProgramFormOpen(true);
  };
  const openEditProgram = (prog: StudyProgram) => {
    setEditingProgram(prog);
    setProgramForm({ name_ar: prog.name_ar, name_en: prog.name_en });
    setProgramFormOpen(true);
  };
  const saveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programForm.name_ar.trim() || !programForm.name_en.trim()) {
      toast.error(
        lang === "ar"
          ? "يرجى إدخال اسم البرنامج بالعربية والإنجليزية"
          : "Please provide both Arabic and English names",
      );
      return;
    }
    setSavingProgram(true);
    try {
      if (editingProgram) {
        await api.patch(`/programs/${editingProgram.id}`, programForm);
        toast.success(t("program_updated"));
      } else {
        await api.post("/programs", programForm);
        toast.success(t("program_added"));
      }
      setProgramFormOpen(false);
      setEditingProgram(null);
      setProgramForm({ name_ar: "", name_en: "" });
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
    const found = programs.find((p) => p.id === val || p.name_ar === val || p.name_en === val);
    if (!found) return val;
    return lang === "ar" ? found.name_ar : found.name_en;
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
      (p) => p.id === rawProg || p.name_ar === rawProg || p.name_en === rawProg,
    );
    const resolvedProgram = matched ? matched.name_ar : rawProg;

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
        toast.success(
          lang === "ar" ? "تم تحديث بيانات الطالب بنجاح" : "Student updated successfully",
        );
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
          lang === "ar" ? "تمت إضافة الطالب بنجاح" : "Student created successfully",
          initial
            ? {
                description:
                  lang === "ar"
                    ? `كلمة المرور الأولية: ${initial} (يجب تغييرها عند أول دخول)`
                    : `Initial password: ${initial} (must be changed at first sign-in)`,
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
        await api.delete(`/students/${confirmTarget.student.id}`);
        toast.success(lang === "ar" ? "تم حذف الطالب" : "Student deleted");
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
  // Quick change academic status
  const updateAcademicStatus = async (student: Student, newStatus: AcademicStatus) => {
    try {
      await api.patch(`/students/${student.id}`, { academicStatus: newStatus });
      setRows((prev) =>
        prev.map((r) => (r.id === student.id ? { ...r, academicStatus: newStatus } : r)),
      );
      toast.success(
        lang === "ar"
          ? `تم تحديث الحالة الأكاديمية إلى: ${newStatus === "ACTIVE" ? "منتظم" : "مجاز / مؤجل"}`
          : `Academic status updated to ${newStatus === "ACTIVE" ? "Active" : "On Leave"}`,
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
        lang === "ar"
          ? `تم تحديث حالة السكن إلى: ${residenceFormStatus === "INSIDE_SAKAN" ? "داخل السكن" : "خارج السكن"}`
          : `Residence status updated to ${residenceFormStatus === "INSIDE_SAKAN" ? "Inside Dorm" : "Outside Dorm"}`,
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
  };
  const filtered = bySearch.filter((r) => {
    if (tab === "active") return (r.academicStatus || "ACTIVE") === "ACTIVE";
    if (tab === "on_leave") return r.academicStatus === "ON_LEAVE";
    if (tab === "inside_sakan") return (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
    if (tab === "outside_sakan") return r.residenceStatus === "OUTSIDE_SAKAN";
    if (tab === "missing_passport") return !r.passport_file_id;
    if (tab === "missing_iqomah") return !r.residency_file_id;
    if (tab === "missing_any") return !r.passport_file_id || !r.residency_file_id;
    return true;
  });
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

    const comparison = valA.localeCompare(valB, lang === "ar" ? "ar" : "en", {
      numeric: true,
      sensitivity: "base",
    });
    return sortOrder === "asc" ? comparison : -comparison;
  });
  const isAdmin = Boolean(
    user && (user.role === "admin" || (user.role as string).toUpperCase() === "ADMIN"),
  );
  const canDelete = isAdmin;

  return {
    loaded,
    t,
    lang,
    user,
    rows,
    setRows,
    search,
    setSearch,
    tab,
    setTab,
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
    canDelete,
  };
}

export type StudentsPageState = ReturnType<typeof useStudentsPage>;
