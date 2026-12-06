import axios from "axios";
import { useEffect, useState, useMemo, useCallback } from "react";
import { api, formatApiError } from "@/lib/api";
import { DEFAULT_SYSTEM_SETTINGS } from "@/lib/print-settings";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { useNotifications } from "@/context/NotificationsContext";
import {
  DocumentRequest,
  DocumentTypeItem,
  StudentProfile,
  StudentVaultDoc,
  SystemSettingData,
} from "./types";

export function useDocumentsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaff = !!user && (user.role === "admin" || user.role === "staff");
  const [rows, setRows] = useState<DocumentRequest[]>([]);
  // true once the first load attempt finishes; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [openNew, setOpenNew] = useState(false);
  const [edit, setEdit] = useState<DocumentRequest | null>(null);
  const [saving, setSaving] = useState(false);
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  // Student profile (for student user)
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  // Staff: list of students (for both dossier lookup & Student Documents tab)
  const [studentsList, setStudentsList] = useState<StudentProfile[]>([]);
  const [studentsMap, setStudentsMap] = useState<Map<string, StudentProfile>>(new Map());
  // System settings state (ticket window + print customization)
  const [systemSettings, setSystemSettings] = useState<SystemSettingData>({
    ...DEFAULT_SYSTEM_SETTINGS,
    is_ticket_window_open: false,
  });
  const [togglingWindow, setTogglingWindow] = useState(false);
  // Print settings modal state (Admin)
  const [openPrintSettings, setOpenPrintSettings] = useState(false);
  // Dossier expansion & printing
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [printableDoc, setPrintableDoc] = useState<{
    doc: DocumentRequest;
    student: StudentProfile | null;
  } | null>(null);
  // Student Edit & Cancel modal state
  const [docToEdit, setDocToEdit] = useState<DocumentRequest | null>(null);
  const [docToCancel, setDocToCancel] = useState<DocumentRequest | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Student & Admin Tabs + Unified Catalog state
  const [studentTab, setStudentTab] = useState<"vault" | "requests">("vault");
  const [staffTab, setStaffTab] = useState<"requests" | "students" | "types">("requests");
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeItem[]>([]);
  const [customDocuments, setCustomDocuments] = useState<StudentVaultDoc[]>([]);

  // Check if current student has a completed Iqomah renewal to show notification
  const hasCompletedIqomahRenewal = useMemo(() => {
    return (
      !isStaff &&
      rows.some(
        (r) => r.request_type === "iqomah_renewal" && r.status.toLowerCase() === "completed",
      )
    );
  }, [isStaff, rows]);

  // Load document requests
  const load = useCallback(
    async (isRetry = false) => {
      if (isRetry) setRetrying(true);
      try {
        const res = await api.get("/documents");
        setRows(res.data);
        setLoadError(null);
        void refreshNotifications();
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
    },
    [loaded, refreshNotifications],
  );

  const loadSystemSettings = useCallback(async () => {
    try {
      const res = await api.get("/settings/system");
      if (res.data) {
        setSystemSettings((prev) => ({ ...prev, ...res.data }));
      }
    } catch {
      // Fallback: remains default
    }
  }, []);

  const handleOpenPrintSettings = () => {
    setOpenPrintSettings(true);
  };

  const loadStudentProfile = useCallback(async () => {
    try {
      const res = await api.get("/students/me");
      setStudentProfile(res.data);
    } catch {
      // Silent error for non-student
    }
  }, []);

  const patchStudentDocument = async (
    field:
      | "passport_file_id"
      | "residency_file_id"
      | "university_card_url"
      | "passport_expiry"
      | "residency_expiry",
    value: string | null,
  ) => {
    try {
      const res = await api.patch("/students/me", { [field]: value });
      setStudentProfile(res.data);
      toast.success(value === null ? t("doc_doc_removed") : t("doc_doc_updated"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  const loadDocumentTypes = useCallback(async () => {
    try {
      const res = await api.get("/document-types");
      if (Array.isArray(res.data)) setDocumentTypes(res.data);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  }, []);

  const loadCustomDocuments = useCallback(async () => {
    try {
      const res = await api.get("/student-documents");
      if (Array.isArray(res.data)) setCustomDocuments(res.data);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  }, []);

  const addCustomDocument = async (payload: {
    documentTypeId: string | null;
    customName: string | null;
    number: string | null;
    issuedAt: string | null;
    expiresAt: string | null;
    fileId: string | null;
  }) => {
    try {
      const res = await api.post("/student-documents", payload);
      setCustomDocuments((prev) => [res.data, ...prev]);
      toast.success(t("doc_doc_added"));
      return true;
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      return false;
    }
  };

  const updateCustomDocumentFile = async (id: string, fileId: string | null) => {
    try {
      const res = await api.patch(`/student-documents/${id}`, { fileId });
      setCustomDocuments((prev) => prev.map((d) => (d.id === id ? res.data : d)));
      toast.success(fileId === null ? t("doc_file_removed") : t("doc_file_updated"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  const deleteCustomDocument = async (id: string) => {
    try {
      await api.delete(`/student-documents/${id}`);
      setCustomDocuments((prev) => prev.filter((d) => d.id !== id));
      toast.success(t("doc_doc_deleted"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  const createDocumentType = async (payload: {
    nameEn: string;
    nameAr: string | null;
    canSelfUpload: boolean;
    canRequest: boolean;
    allowMultiple: boolean;
    savesToVault: boolean;
    hideWhenExpired: boolean;
    iqomahOnly: boolean;
    requiresAttachment: boolean;
    requiresResultFile: boolean;
    hasNumber: boolean;
    hasIssueDate: boolean;
    hasExpiryDate: boolean;
    hasIssuedBy: boolean;
  }) => {
    try {
      const res = await api.post("/document-types", payload);
      setDocumentTypes((prev) => [...prev, res.data]);
      toast.success(t("doc_type_added"));
      return true;
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      return false;
    }
  };

  const updateDocumentType = async (
    id: string,
    patch: Partial<
      Pick<
        DocumentTypeItem,
        | "nameEn"
        | "nameAr"
        | "active"
        | "isOpen"
        | "canSelfUpload"
        | "canRequest"
        | "allowMultiple"
        | "savesToVault"
        | "hideWhenExpired"
        | "iqomahOnly"
        | "requiresAttachment"
        | "requiresResultFile"
        | "hasNumber"
        | "hasIssueDate"
        | "hasExpiryDate"
        | "hasIssuedBy"
      >
    >,
  ) => {
    try {
      const res = await api.patch(`/document-types/${id}`, patch);
      const updated: DocumentTypeItem = res.data;
      setDocumentTypes((prev) => prev.map((dt) => (dt.id === id ? updated : dt)));
      if (updated.code === "RETURN_TICKET" && "isOpen" in patch) {
        setSystemSettings((prev) => ({
          ...prev,
          is_ticket_window_open: Boolean(updated.isOpen),
        }));
      }

      const label = lang === "ar" ? updated.nameAr || updated.nameEn : updated.nameEn;
      const keys = Object.keys(patch);
      const isWindowToggle =
        "isOpen" in patch && keys.every((k) => k === "isOpen" || k === "canRequest");
      const isActiveToggle = keys.length === 1 && keys[0] === "active";

      if (isWindowToggle) {
        toast.success(
          (patch.isOpen ? t("doc_type_window_opened") : t("doc_type_window_closed")).replace(
            "{label}",
            label,
          ),
        );
      } else if (isActiveToggle) {
        toast.success(
          (patch.active ? t("doc_type_activated") : t("doc_type_deactivated")).replace(
            "{label}",
            label,
          ),
        );
      } else {
        toast.success(t("doc_type_updated").replace("{label}", label));
      }
      return true;
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      return false;
    }
  };

  const deleteDocumentType = async (id: string) => {
    try {
      await api.delete(`/document-types/${id}`);
      setDocumentTypes((prev) => prev.filter((dt) => dt.id !== id));
      toast.success(t("doc_type_deleted"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };

  const loadAllStudentsForStaff = useCallback(async () => {
    try {
      const res = await api.get("/students");
      if (Array.isArray(res.data)) {
        setStudentsList(res.data);
        const map = new Map<string, StudentProfile>();
        for (const s of res.data) {
          if (s.user_id) map.set(s.user_id, s);
          if (s.id) map.set(s.id, s);
        }
        setStudentsMap(map);
      }
    } catch {
      // Silent catch
    }
  }, []);

  const handleCancelDocument = async () => {
    if (!docToCancel) return;
    setCancelling(true);
    try {
      await api.patch(`/documents/${docToCancel.id}`, { status: "cancelled" });
      toast.success(t("request_cancelled_success"));
      setDocToCancel(null);
      load();
    } catch (e) {
      const errMsg = axios.isAxiosError(e)
        ? e.response?.data?.message || e.response?.data?.detail
        : undefined;
      toast.error(formatApiError(errMsg));
    } finally {
      setCancelling(false);
    }
  };

  const retryLoad = () => {
    void load(true);
    void loadSystemSettings();
    void loadDocumentTypes();
    if (isStaff) {
      void loadAllStudentsForStaff();
    } else {
      void loadStudentProfile();
      void loadCustomDocuments();
    }
  };

  useEffect(() => {
    void load();
    void loadSystemSettings();
    void loadDocumentTypes();
    if (isStaff) {
      void loadAllStudentsForStaff();
    } else {
      void loadStudentProfile();
      void loadCustomDocuments();
      if (user && user.role === "student") {
        markRead("documents");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run initial data fetch when auth/role changes
  }, [isStaff, user, markRead]);

  // Toggle ticket window (Staff/Admin)
  const toggleTicketWindow = async (newVal: boolean) => {
    setTogglingWindow(true);
    try {
      await api.patch("/settings/system", { is_ticket_window_open: newVal });
      setSystemSettings((prev) => ({ ...prev, is_ticket_window_open: newVal }));
      setDocumentTypes((prev) =>
        prev.map((dt) => (dt.code === "RETURN_TICKET" ? { ...dt, isOpen: newVal } : dt)),
      );
      toast.success(newVal ? t("ticket_window_opened_toast") : t("ticket_window_closed_toast"));
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setTogglingWindow(false);
    }
  };

  // Submit edit (status & admin_note)
  const submitEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!edit) return;

    // Check softcopy letter of enrollment requirement
    const isSoftcopy =
      edit.request_type === "letter_of_enrollment" &&
      edit.dynamic_data?.delivery_method === "softcopy";
    if (isSoftcopy && (edit.status || "").toLowerCase() === "completed" && !edit.result_file_id) {
      toast.error(t("upload_result_file"));
      return;
    }

    setSaving(true);
    try {
      await api.patch(`/documents/${edit.id}`, {
        status: edit.status,
        admin_note: edit.admin_note,
        result_file_id: edit.result_file_id || null,
      });
      toast.success(t("doc_request_updated_toast"));
      setEdit(null);
      void load();
      if (isStaff) void loadAllStudentsForStaff();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  // Helper to resolve student profile for a document
  const getStudentForDoc = useCallback(
    (doc: DocumentRequest): StudentProfile | null => {
      if (!isStaff) return studentProfile;
      return studentsMap.get(doc.user_id) || null;
    },
    [isStaff, studentProfile, studentsMap],
  );

  // Print trigger
  const handlePrintDossier = (doc: DocumentRequest) => {
    if (!isStaff) return;
    const student = getStudentForDoc(doc);
    setPrintableDoc({ doc, student });
    toast.info(t("doc_preparing_dossier_print"));
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Filtered rows for Admin & Student
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      // Client-side safety check: Student MUST only see their own documents
      if (!isStaff && user && r.user_id !== user.id) {
        return false;
      }

      // 1. Status Filter
      if (filterStatus !== "ALL" && r.status.toLowerCase() !== filterStatus.toLowerCase()) {
        return false;
      }

      // 2. Request Type Filter
      if (filterType !== "ALL" && r.request_type !== filterType) {
        return false;
      }

      // 3. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const student = getStudentForDoc(r);
        const studentName = (
          student?.arabicName ||
          student?.englishName ||
          student?.full_name ||
          r.user_name ||
          ""
        ).toLowerCase();
        const residencyNum = (
          student?.residency_number ||
          student?.residencyNumber ||
          ""
        ).toLowerCase();
        const passportNum = (
          student?.passport_number ||
          student?.passportNumber ||
          ""
        ).toLowerCase();
        const newPassportNum = (r.dynamic_data?.new_passport_number || "").toLowerCase();
        const notes = (r.notes || "").toLowerCase();
        const dynData = JSON.stringify(r.dynamic_data || "").toLowerCase();

        const matches =
          studentName.includes(q) ||
          residencyNum.includes(q) ||
          passportNum.includes(q) ||
          newPassportNum.includes(q) ||
          notes.includes(q) ||
          dynData.includes(q);

        if (!matches) return false;
      }

      return true;
    });
  }, [rows, filterStatus, filterType, searchQuery, isStaff, user, getStudentForDoc]);

  return {
    loaded,
    loadError,
    retrying,
    retryLoad,
    t,
    lang,
    user,
    markRead,
    isStaff,
    rows,
    setRows,
    openNew,
    setOpenNew,
    edit,
    setEdit,
    saving,
    setSaving,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    filterType,
    setFilterType,
    studentProfile,
    setStudentProfile,
    studentsMap,
    setStudentsMap,
    systemSettings,
    setSystemSettings,
    togglingWindow,
    setTogglingWindow,
    openPrintSettings,
    setOpenPrintSettings,
    expandedDocId,
    setExpandedDocId,
    printableDoc,
    setPrintableDoc,
    docToEdit,
    setDocToEdit,
    docToCancel,
    setDocToCancel,
    cancelling,
    setCancelling,
    handleCancelDocument,
    hasCompletedIqomahRenewal,
    load,
    loadSystemSettings,
    handleOpenPrintSettings,
    loadStudentProfile,
    patchStudentDocument,
    studentTab,
    setStudentTab,
    staffTab,
    setStaffTab,
    studentsList,
    documentTypes,
    customDocuments,
    addCustomDocument,
    updateCustomDocumentFile,
    deleteCustomDocument,
    createDocumentType,
    updateDocumentType,
    deleteDocumentType,
    loadAllStudentsForStaff,
    toggleTicketWindow,
    submitEdit,
    getStudentForDoc,
    handlePrintDossier,
    filteredRows,
  };
}

export type DocumentsPageState = ReturnType<typeof useDocumentsPage>;
