import axios from "axios";
import { useEffect, useState, useMemo } from "react";
import { api, formatApiError } from "@/lib/api";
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
  // true once the first load succeeded; until then pages show skeletons
  const [loaded, setLoaded] = useState(false);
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
    is_ticket_window_open: false,
    print_letterhead_url: null,
    print_logo_url: null,
    print_header_title_ar: "المملكة العربية السعودية",
    print_header_subtitle_ar:
      "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
    print_header_title_en: "Kingdom of Saudi Arabia",
    print_header_subtitle_en:
      "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
    print_layout_style: "standard",
    print_signature_name: "مشرف الإسكان الطلابي",
    print_footer_text: null,
  });
  const [togglingWindow, setTogglingWindow] = useState(false);
  // Print settings modal state (Admin)
  const [openPrintSettings, setOpenPrintSettings] = useState(false);
  const [printSettingsTab, setPrintSettingsTab] = useState<"editor" | "preview">("editor");
  const [printLayoutStyle, setPrintLayoutStyle] = useState<"standard" | "custom_image">("standard");
  const [printLetterheadUrl, setPrintLetterheadUrl] = useState<string | null>(null);
  const [printLogoUrl, setPrintLogoUrl] = useState<string | null>(null);
  const [printHeaderTitleAr, setPrintHeaderTitleAr] = useState("المملكة العربية السعودية");
  const [printHeaderSubtitleAr, setPrintHeaderSubtitleAr] = useState(
    "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
  );
  const [printHeaderTitleEn, setPrintHeaderTitleEn] = useState("Kingdom of Saudi Arabia");
  const [printHeaderSubtitleEn, setPrintHeaderSubtitleEn] = useState(
    "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
  );
  const [printSignatureName, setPrintSignatureName] = useState("مشرف الإسكان الطلابي");
  const [printFooterText, setPrintFooterText] = useState("");
  const [savingPrintSettings, setSavingPrintSettings] = useState(false);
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
  // Check if current student has a completed Iqomah renewal to show notification
  const hasCompletedIqomahRenewal = useMemo(() => {
    return (
      !isStaff &&
      rows.some(
        (r) => r.request_type === "iqomah_renewal" && r.status.toLowerCase() === "completed",
      )
    );
  }, [isStaff, rows]);
  // Load document requests and ticket window status
  const load = async () => {
    try {
      const res = await api.get("/documents");
      setRows(res.data);
      void refreshNotifications();
    } catch (e) {
      if (loaded)
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setLoaded(true);
    }
  };
  const loadSystemSettings = async () => {
    try {
      const res = await api.get("/settings/system");
      if (res.data) {
        setSystemSettings(res.data);
        setPrintLayoutStyle(
          (res.data.print_layout_style as "standard" | "custom_image") || "standard",
        );
        setPrintLetterheadUrl(res.data.print_letterhead_url || null);
        setPrintLogoUrl(res.data.print_logo_url || null);
        setPrintHeaderTitleAr(res.data.print_header_title_ar ?? "المملكة العربية السعودية");
        setPrintHeaderSubtitleAr(
          res.data.print_header_subtitle_ar ??
            "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
        );
        setPrintHeaderTitleEn(res.data.print_header_title_en ?? "Kingdom of Saudi Arabia");
        setPrintHeaderSubtitleEn(
          res.data.print_header_subtitle_en ??
            "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
        );
        setPrintSignatureName(res.data.print_signature_name ?? "مشرف الإسكان الطلابي");
        setPrintFooterText(res.data.print_footer_text || "");
      }
    } catch {
      // Fallback: remains default
    }
  };
  const handleOpenPrintSettings = () => {
    setPrintLayoutStyle(
      (systemSettings.print_layout_style as "standard" | "custom_image") || "standard",
    );
    setPrintLetterheadUrl(systemSettings.print_letterhead_url || null);
    setPrintLogoUrl(systemSettings.print_logo_url || null);
    setPrintHeaderTitleAr(systemSettings.print_header_title_ar ?? "المملكة العربية السعودية");
    setPrintHeaderSubtitleAr(
      systemSettings.print_header_subtitle_ar ??
        "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي",
    );
    setPrintHeaderTitleEn(systemSettings.print_header_title_en ?? "Kingdom of Saudi Arabia");
    setPrintHeaderSubtitleEn(
      systemSettings.print_header_subtitle_en ??
        "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin",
    );
    setPrintSignatureName(systemSettings.print_signature_name ?? "مشرف الإسكان الطلابي");
    setPrintFooterText(systemSettings.print_footer_text || "");
    setPrintSettingsTab("editor");
    setOpenPrintSettings(true);
  };
  const loadStudentProfile = async () => {
    try {
      const res = await api.get("/students/me");
      setStudentProfile(res.data);
    } catch {
      // Silent error for non-student
    }
  };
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
      toast.success(
        value === null
          ? lang === "ar"
            ? "تم إزالة المستند"
            : "Document removed"
          : lang === "ar"
            ? "تم تحديث المستند بنجاح"
            : "Document updated",
      );
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const loadDocumentTypes = async () => {
    try {
      const res = await api.get("/document-types");
      if (Array.isArray(res.data)) setDocumentTypes(res.data);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const loadCustomDocuments = async () => {
    try {
      const res = await api.get("/student-documents");
      if (Array.isArray(res.data)) setCustomDocuments(res.data);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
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
      toast.success(lang === "ar" ? "تمت إضافة المستند" : "Document added");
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
      toast.success(
        fileId === null
          ? lang === "ar"
            ? "تم إزالة الملف"
            : "File removed"
          : lang === "ar"
            ? "تم تحديث الملف"
            : "File updated",
      );
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const deleteCustomDocument = async (id: string) => {
    try {
      await api.delete(`/student-documents/${id}`);
      setCustomDocuments((prev) => prev.filter((d) => d.id !== id));
      toast.success(lang === "ar" ? "تم حذف المستند" : "Document deleted");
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
      toast.success(lang === "ar" ? "تمت إضافة النوع بنجاح" : "Type added");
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
          patch.isOpen
            ? lang === "ar"
              ? `تم فتح نافذة الطلب — ${label}`
              : `${label}: Request window opened`
            : lang === "ar"
              ? `تم إغلاق نافذة الطلب — ${label}`
              : `${label}: Request window closed`,
        );
      } else if (isActiveToggle) {
        toast.success(
          patch.active
            ? lang === "ar"
              ? `تم تفعيل ${label}`
              : `${label} activated`
            : lang === "ar"
              ? `تم تعطيل ${label}`
              : `${label} deactivated`,
        );
      } else {
        toast.success(
          lang === "ar" ? `تم تحديث ${label} بنجاح` : `${label} updated`,
        );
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
      toast.success(lang === "ar" ? "تم حذف النوع" : "Type deleted");
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    }
  };
  const loadAllStudentsForStaff = async () => {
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
  };
  useEffect(() => {
    load();
    loadSystemSettings();
    loadDocumentTypes();
    if (isStaff) {
      loadAllStudentsForStaff();
    } else {
      loadStudentProfile();
      loadCustomDocuments();
      if (user && user.role === "student") {
        markRead("documents");
      }
    }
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
  // Save print settings (Admin)
  const savePrintSettings = async () => {
    setSavingPrintSettings(true);
    try {
      const payload = {
        print_layout_style: printLayoutStyle,
        print_letterhead_url: printLetterheadUrl || null,
        print_logo_url: printLogoUrl || null,
        print_header_title_ar: printHeaderTitleAr.trim() || null,
        print_header_subtitle_ar: printHeaderSubtitleAr.trim() || null,
        print_header_title_en: printHeaderTitleEn.trim() || null,
        print_header_subtitle_en: printHeaderSubtitleEn.trim() || null,
        print_signature_name: printSignatureName.trim() || null,
        print_footer_text: printFooterText.trim() || null,
      };
      const res = await api.patch("/settings/system", payload);
      if (res.data) {
        setSystemSettings(res.data);
      }
      toast.success(t("print_settings_saved"));
      setOpenPrintSettings(false);
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSavingPrintSettings(false);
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
      toast.success(lang === "ar" ? "تم تحديث الطلب بنجاح" : "Updated successfully");
      setEdit(null);
      load();
      if (isStaff) loadAllStudentsForStaff();
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };
  // Helper to resolve student profile for a document
  const getStudentForDoc = (doc: DocumentRequest): StudentProfile | null => {
    if (!isStaff) return studentProfile;
    return studentsMap.get(doc.user_id) || null;
  };
  // Print trigger
  const handlePrintDossier = (doc: DocumentRequest) => {
    if (!isStaff) return;
    const student = getStudentForDoc(doc);
    setPrintableDoc({ doc, student });
    toast.info(lang === "ar" ? "جاري تجهيز التقرير للطباعة..." : "Preparing dossier for print...");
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
  }, [rows, filterStatus, filterType, searchQuery, studentsMap, studentProfile]);

  return {
    loaded,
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
    printSettingsTab,
    setPrintSettingsTab,
    printLayoutStyle,
    setPrintLayoutStyle,
    printLetterheadUrl,
    setPrintLetterheadUrl,
    printLogoUrl,
    setPrintLogoUrl,
    printHeaderTitleAr,
    setPrintHeaderTitleAr,
    printHeaderSubtitleAr,
    setPrintHeaderSubtitleAr,
    printHeaderTitleEn,
    setPrintHeaderTitleEn,
    printHeaderSubtitleEn,
    setPrintHeaderSubtitleEn,
    printSignatureName,
    setPrintSignatureName,
    printFooterText,
    setPrintFooterText,
    savingPrintSettings,
    setSavingPrintSettings,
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
    savePrintSettings,
    submitEdit,
    getStudentForDoc,
    handlePrintDossier,
    filteredRows,
  };
}

export type DocumentsPageState = ReturnType<typeof useDocumentsPage>;
