import axios from "axios";
import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { api, formatApiError } from "@/lib/api";
import { DEFAULT_SYSTEM_SETTINGS } from "@/lib/print-settings";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useWorkspaceMode } from "@/context/WorkspaceModeContext";
import { toast } from "sonner";
import { useNotifications } from "@/context/NotificationsContext";
import {
  getServiceMeta,
  toCatalogServiceCode,
  type ServiceCategory,
} from "@/lib/documents/service-registry";
import { isStipendDisbursementRequest } from "./requestHelpers";
import type { StipendQmsVariant } from "../_components/PrintableStipendQmsForms";
import {
  DocumentRequest,
  DocumentTypeItem,
  DocumentsContextData,
  FormDataValues,
  StudentProfile,
  StudentVaultDoc,
  SystemSettingData,
} from "./types";

export type DocumentsKpiFilter = "NONE" | "OPEN" | "EXPIRING" | "MISSING" | "COMPLETED";
export type VaultStatusFilter = "all" | "uploaded" | "missing" | "expiring";
export type RequestScope = "active" | "all";
export type DocumentCategoryFilter = "all" | ServiceCategory;
export type EditDocumentRequestState = DocumentRequest & {
  new_expiry_date?: string | null;
};

const RESOLVED_STATUSES = new Set(["completed", "rejected", "cancelled"]);

function daysUntilDate(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function sanitizeCsvCell(raw: string | null | undefined): string {
  const str = String(raw ?? "");
  const safe = /^(?:[\s\x00-\x1f]*[=+\-@]|[\t\r\n])/.test(str) ? `'${str}` : str;
  return /[",;\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function useDocumentsPage() {
  const { t, lang } = useI18n();
  const { user, hasAnyScope, hasScope } = useAuth();
  const { workspaceMode } = useWorkspaceMode();
  const { markRead, refresh: refreshNotifications } = useNotifications();
  const isStaffView = workspaceMode === "staff";
  const canReadDocs =
    isStaffView && hasAnyScope(["documents:read", "documents:process", "documents:export"]);
  const canProcessDocs = isStaffView && hasScope("documents:process");
  const canExportDocs = isStaffView && hasScope("documents:export");
  const canManageTravel = isStaffView && hasScope("travel:manage");
  const canReadStudents = isStaffView && hasScope("students:read_basic");
  const canDormSettings = isStaffView && hasScope("settings:dorm_manage");
  const isStaff = isStaffView && (canReadDocs || canManageTravel);

  const [rows, setRows] = useState<DocumentRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  // Dialogs & modals
  const [openNew, setOpenNew] = useState(false);
  const [addStudentDocOpen, setAddStudentDocOpen] = useState(false);
  const [edit, setEdit] = useState<EditDocumentRequestState | null>(null);
  const [saving, setSaving] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [updatingDocId, setUpdatingDocId] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [categoryFilter, setCategoryFilterState] = useState<DocumentCategoryFilter>("all");
  const [filterType, setFilterType] = useState("all");
  const [requestScope, setRequestScope] = useState<RequestScope>("active");
  const [kpiFilter, setKpiFilter] = useState<DocumentsKpiFilter>("NONE");
  const [vaultStatusFilter, setVaultStatusFilter] = useState<VaultStatusFilter>("all");

  // Profiles & Catalog
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [studentsList, setStudentsList] = useState<StudentProfile[]>([]);
  const [studentsMap, setStudentsMap] = useState<Map<string, StudentProfile>>(new Map());
  const [systemSettings, setSystemSettings] = useState<SystemSettingData>({
    ...DEFAULT_SYSTEM_SETTINGS,
    is_ticket_window_open: false,
  });

  // Print & Student Edit/Cancel
  const [openPrintSettings, setOpenPrintSettings] = useState(false);
  const [printableDoc, setPrintableDoc] = useState<{
    doc: DocumentRequest;
    student: StudentProfile | null;
  } | null>(null);
  const [stipendQmsDialogDoc, setStipendQmsDialogDoc] = useState<DocumentRequest | null>(null);
  const [stipendQmsPrintJob, setStipendQmsPrintJob] = useState<{
    doc: DocumentRequest;
    student: StudentProfile | null;
    variant: StipendQmsVariant;
    includeHeaderFooter: boolean;
  } | null>(null);
  const [docToEdit, setDocToEdit] = useState<DocumentRequest | null>(null);
  const [docToCancel, setDocToCancel] = useState<DocumentRequest | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Tabs & Catalog state
  const [studentTab, setStudentTab] = useState<"vault" | "requests">("vault");
  const [staffTab, setStaffTab] = useState<"requests" | "students" | "types">("requests");
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeItem[]>([]);
  const [customDocuments, setCustomDocuments] = useState<StudentVaultDoc[]>([]);
  const [documentsContext, setDocumentsContext] = useState<DocumentsContextData | null>(null);
  const [contextLoaded, setContextLoaded] = useState(false);
  const [preselectedServiceCode, setPreselectedServiceCode] = useState<string | null>(null);
  const [preselectedPrefill, setPreselectedPrefill] = useState<Partial<FormDataValues> | null>(
    null,
  );

  // Optional contextual CSV exporter registered by StudentDocumentsDirectory when on Vault tab
  const vaultExporterRef = useRef<(() => void) | null>(null);
  const registerVaultExporter = useCallback((fn: (() => void) | null) => {
    vaultExporterRef.current = fn;
  }, []);

  const hasCompletedIqomahRenewal = useMemo(() => {
    return (
      !isStaff &&
      rows.some(
        (r) => r.request_type === "iqomah_renewal" && r.status.toLowerCase() === "completed",
      )
    );
  }, [isStaff, rows]);

  const load = useCallback(
    async (isRetry = false) => {
      if (isStaffView && !canReadDocs) {
        setRows([]);
        setLoadError(null);
        setLoaded(true);
        if (isRetry) setRetrying(false);
        return;
      }
      if (isRetry) setRetrying(true);
      try {
        const res = await api.get("/documents", {
          params: canReadDocs ? { view: "staff" } : undefined,
        });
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
    [isStaffView, canReadDocs, loaded, refreshNotifications],
  );

  const loadSystemSettings = useCallback(async () => {
    try {
      const res = await api.get("/settings/system");
      if (res.data) {
        setSystemSettings((prev) => ({ ...prev, ...res.data }));
      }
    } catch {
      // Fallback remains default
    }
  }, []);

  const handleOpenPrintSettings = () => setOpenPrintSettings(true);

  const loadStudentProfile = useCallback(async () => {
    try {
      const res = await api.get("/students/me");
      setStudentProfile(res.data);
    } catch {
      // Silent error for non-student
    }
  }, []);

  const loadDocumentsContext = useCallback(async () => {
    try {
      const res = await api.get<DocumentsContextData>("/documents/context");
      setDocumentsContext(res.data);
    } catch {
      // Silent error if context unavailable
    } finally {
      setContextLoaded(true);
    }
  }, []);

  const reloadContext = useCallback(async () => {
    await Promise.all([loadDocumentsContext(), loadStudentProfile()]);
  }, [loadDocumentsContext, loadStudentProfile]);

  const openNewRequestWithCode = useCallback(
    (code: string, prefill?: Partial<FormDataValues>) => {
      setPreselectedServiceCode(toCatalogServiceCode(code));
      setPreselectedPrefill(prefill ?? null);
      setOpenNew(true);
    },
    [],
  );

  const clearPreselectedService = useCallback(() => {
    setPreselectedServiceCode(null);
    setPreselectedPrefill(null);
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
      void loadDocumentsContext();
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
    category?: ServiceCategory;
    sortOrder?: number;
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
        | "category"
        | "sortOrder"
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
      void load();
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
    if (!isStaffView || canReadDocs) {
      void loadDocumentTypes();
    }
    if (isStaffView) {
      if (canReadDocs && canReadStudents) {
        void loadAllStudentsForStaff();
      }
    } else {
      void loadStudentProfile();
      void loadCustomDocuments();
      void loadDocumentsContext();
    }
  };

  useEffect(() => {
    void load();
    void loadSystemSettings();
    if (!isStaffView || canReadDocs) {
      void loadDocumentTypes();
    }
    if (isStaffView) {
      setContextLoaded(true);
      if (canReadDocs && canReadStudents) {
        void loadAllStudentsForStaff();
      }
    } else {
      setContextLoaded(false);
      void loadStudentProfile();
      void loadCustomDocuments();
      void loadDocumentsContext();
      if (user && user.role === "student") {
        markRead("documents");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run initial data fetch when workspace mode/scopes change
  }, [isStaffView, canReadDocs, canReadStudents, user, markRead]);

  // Check whether completing this request requires uploading a result PDF (mirrors backend rule)
  const requiresResultFileForDoc = useCallback(
    (doc: DocumentRequest): boolean => {
      const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);
      const isSoftcopyLetter =
        canonical === "LETTER_OF_ENROLLMENT" &&
        String(doc.dynamic_data?.delivery_method ?? "").toLowerCase() === "softcopy";
      if (isSoftcopyLetter) return true;
      if (doc.documentType?.requiresResultFile === true) return true;
      const dt = documentTypes.find((d) => toCatalogServiceCode(d.code) === canonical);
      return Boolean(dt?.requiresResultFile);
    },
    [documentTypes],
  );

  // Quick status update (used by Split Next-Step Action Button & Dropdown)
  const quickUpdateStatus = async (doc: DocumentRequest, nextStatus: string) => {
    const normalized = nextStatus.toLowerCase();

    // Requests requiring a finalized PDF open the Review Modal pre-set to Completed so admin can attach it
    if (normalized === "completed" && requiresResultFileForDoc(doc) && !doc.result_file_id) {
      setEdit({ ...doc, status: "completed" });
      toast.info(t("doc_result_file_required"));
      return;
    }

    setUpdatingDocId(doc.id);
    try {
      await api.patch(`/documents/${doc.id}`, {
        status: normalized,
        admin_note: doc.admin_note || "",
        result_file_id: doc.result_file_id || null,
      });
      setRows((prev) =>
        prev.map((r) => (r.id === doc.id ? { ...r, status: normalized } : r)),
      );
      toast.success(t("doc_request_updated_toast"));
      void refreshNotifications();
      if (isStaff && normalized === "completed") {
        void loadAllStudentsForStaff();
      }
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setUpdatingDocId(null);
    }
  };

  // Submit full edit from Review & Dossier modal
  const submitEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!edit) return;

    if (
      (edit.status || "").toLowerCase() === "completed" &&
      requiresResultFileForDoc(edit) &&
      !edit.result_file_id
    ) {
      toast.error(t("doc_result_file_required"));
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        status: edit.status,
        admin_note: edit.admin_note,
        result_file_id: edit.result_file_id || null,
      };
      if (
        (edit.status || "").toLowerCase() === "completed" &&
        edit.new_expiry_date &&
        edit.new_expiry_date.trim()
      ) {
        payload.new_expiry_date = edit.new_expiry_date.trim();
      }
      await api.patch(`/documents/${edit.id}`, payload);
      toast.success(t("doc_request_updated_toast"));
      setEdit(null);
      void load();
      if (isStaff) {
        void loadAllStudentsForStaff();
      } else {
        void loadCustomDocuments();
      }
    } catch (e) {
      toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  };

  const getStudentForDoc = useCallback(
    (doc: DocumentRequest): StudentProfile | null => {
      if (!isStaff) return studentProfile;
      return studentsMap.get(doc.user_id) || null;
    },
    [isStaff, studentProfile, studentsMap],
  );

  const handlePrintDossier = (doc: DocumentRequest) => {
    if (!isStaff) return;
    const student = getStudentForDoc(doc);
    setStipendQmsPrintJob(null);
    setPrintableDoc({ doc, student });
    if (typeof document !== "undefined") {
      document.documentElement.dataset.printTarget = "dossier";
    }
    const cleanup = () => {
      if (typeof document !== "undefined") {
        delete document.documentElement.dataset.printTarget;
      }
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    toast.info(t("doc_preparing_dossier_print"));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const currentUserId = user && typeof user === "object" ? user.id : null;

  const openStipendQmsPrint = useCallback(
    (doc: DocumentRequest) => {
      if (!isStipendDisbursementRequest(doc)) return;
      if (!isStaff && doc.user_id !== currentUserId) return;
      setStipendQmsDialogDoc(doc);
    },
    [isStaff, currentUserId],
  );

  const handlePrintStipendQms = useCallback(
    (variant: StipendQmsVariant, includeHeaderFooter: boolean) => {
      if (!stipendQmsDialogDoc) return;
      if (!isStipendDisbursementRequest(stipendQmsDialogDoc)) return;
      if (!isStaff && stipendQmsDialogDoc.user_id !== currentUserId) return;

      const student = getStudentForDoc(stipendQmsDialogDoc);
      setPrintableDoc(null);
      setStipendQmsPrintJob({
        doc: stipendQmsDialogDoc,
        student,
        variant,
        includeHeaderFooter,
      });
      setStipendQmsDialogDoc(null);
      if (typeof document !== "undefined") {
        document.documentElement.dataset.printTarget = "stipend-qms";
      }
      const cleanup = () => {
        if (typeof document !== "undefined") {
          delete document.documentElement.dataset.printTarget;
        }
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      toast.info(t("qms_preparing_print"));
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.print();
        });
      });
    },
    [stipendQmsDialogDoc, isStaff, currentUserId, getStudentForDoc, t],
  );

  // Staff KPI metrics (Requests + Vault compliance)
  const staffStats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let pending = 0;
    let inProgress = 0;
    let completedMonth = 0;

    for (const r of rows) {
      const st = r.status.toLowerCase();
      if (st === "pending") pending += 1;
      else if (st === "in_progress") inProgress += 1;
      else if (st === "completed") {
        const created = new Date(r.created_at).getTime();
        if (!Number.isNaN(created) && created >= monthStart) completedMonth += 1;
      }
    }

    let expired = 0;
    let within30d = 0;
    let missingVault = 0;

    for (const s of studentsList) {
      const pDays = daysUntilDate(s.passportExpiry ?? s.passport_expiry);
      const rDays = daysUntilDate(s.residencyExpiry ?? s.residency_expiry);
      const minDays =
        pDays !== null && rDays !== null
          ? Math.min(pDays, rDays)
          : pDays !== null
            ? pDays
            : rDays;
      if (minDays !== null) {
        if (minDays < 0) expired += 1;
        else if (minDays <= 30) within30d += 1;
      }
      const hasPassport = Boolean(s.passport_file_id);
      const hasResidency = Boolean(s.residency_file_id || s.iqomah_file_id);
      if (!hasPassport || !hasResidency) missingVault += 1;
    }

    return {
      openRequests: pending + inProgress,
      pending,
      inProgress,
      expiringTotal: expired + within30d,
      expired,
      within30d,
      missingVault,
      completedMonth,
    };
  }, [rows, studentsList]);

  // Student KPI metrics
  const studentStats = useMemo(() => {
    const coreFiles = [
      Boolean(studentProfile?.passport_file_id),
      Boolean(studentProfile?.residency_file_id || studentProfile?.iqomah_file_id),
      Boolean(studentProfile?.universityCardUrl || studentProfile?.university_card_url),
    ];
    const uploadedCore = coreFiles.filter(Boolean).length;
    const totalCore = coreFiles.length;
    const iqomahDays = daysUntilDate(
      studentProfile?.residencyExpiry ?? studentProfile?.residency_expiry,
    );
    const activeRequests = rows.filter((r) => {
      const st = r.status.toLowerCase();
      return st === "pending" || st === "in_progress" || st === "approved";
    }).length;
    return {
      uploadedCore,
      totalCore,
      missingCore: totalCore - uploadedCore,
      iqomahDays,
      activeRequests,
    };
  }, [studentProfile, rows]);

  const toggleKpiFilter = (next: DocumentsKpiFilter) => {
    if (kpiFilter === next) {
      setKpiFilter("NONE");
      setFilterStatus("ALL");
      setRequestScope("active");
      setVaultStatusFilter("all");
      return;
    }
    setKpiFilter(next);
    if (next === "OPEN") {
      setStaffTab("requests");
      setRequestScope("active");
      setFilterStatus("ALL");
    } else if (next === "COMPLETED") {
      setStaffTab("requests");
      setRequestScope("all");
      setFilterStatus("completed");
    } else if (next === "EXPIRING") {
      setStaffTab("students");
      setVaultStatusFilter("expiring");
    } else if (next === "MISSING") {
      setStaffTab("students");
      setVaultStatusFilter("missing");
    }
  };

  const setCategoryFilter = useCallback(
    (next: DocumentCategoryFilter) => {
      setCategoryFilterState(next);
      if (next !== "all" && filterType !== "all" && filterType !== "ALL") {
        const matched = documentTypes.find(
          (dt) =>
            dt.id === filterType ||
            toCatalogServiceCode(dt.code) === toCatalogServiceCode(filterType),
        );
        const dtCat = (
          matched?.category ||
          getServiceMeta(matched?.code || filterType)?.category ||
          "GENERAL"
        ).toUpperCase();
        if (dtCat !== next) {
          setFilterType("all");
        }
      }
    },
    [documentTypes, filterType],
  );

  const resetRequestFilters = () => {
    setSearchQuery("");
    setFilterStatus("ALL");
    setCategoryFilterState("all");
    setFilterType("all");
    setRequestScope("active");
    if (kpiFilter === "OPEN" || kpiFilter === "COMPLETED") {
      setKpiFilter("NONE");
    }
  };

  const activeRequestsTotal = useMemo(
    () => rows.filter((r) => !RESOLVED_STATUSES.has(r.status.toLowerCase())).length,
    [rows],
  );

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (!isStaff && user && r.user_id !== user.id) return false;

      const st = r.status.toLowerCase();
      const canonical = toCatalogServiceCode(r.documentType?.code || r.request_type);
      const rowCategory = (
        r.documentType?.category ||
        getServiceMeta(canonical)?.category ||
        "GENERAL"
      ).toUpperCase();

      // Staff active queue hides completed/rejected/cancelled unless viewing All or explicitly filtering them
      if (isStaff && requestScope === "active" && filterStatus === "ALL") {
        if (RESOLVED_STATUSES.has(st)) return false;
      }

      // KPI open filter (pending or in_progress)
      if (isStaff && kpiFilter === "OPEN") {
        if (st !== "pending" && st !== "in_progress") return false;
      }

      if (filterStatus !== "ALL" && st !== filterStatus.toLowerCase()) {
        return false;
      }

      if (categoryFilter !== "all" && rowCategory !== categoryFilter) {
        return false;
      }

      if (filterType !== "all" && filterType !== "ALL") {
        const targetCanonical = toCatalogServiceCode(filterType);
        const matchesId = r.documentTypeId === filterType;
        const matchesCode =
          canonical === targetCanonical ||
          r.request_type.toLowerCase() === filterType.toLowerCase() ||
          (r.documentType?.code ?? "").toUpperCase() === filterType.toUpperCase();
        if (!matchesId && !matchesCode) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const student = getStudentForDoc(r);
        const snap = r.studentSnapshot;
        const studentName = (
          snap?.nameAr ||
          snap?.nameEn ||
          student?.arabicName ||
          student?.englishName ||
          student?.full_name ||
          r.user_name ||
          ""
        ).toLowerCase();
        const univId = (
          snap?.universityId ||
          student?.universityId ||
          student?.university_id ||
          ""
        ).toLowerCase();
        const room = (student?.roomNumber || student?.room_number || "").toLowerCase();
        const residencyNum = (
          snap?.residencyNumber ||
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
        const typeLabel = [
          r.documentType?.nameEn,
          r.documentType?.nameAr,
          t(r.request_type),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const dynData = JSON.stringify(r.dynamic_data || "").toLowerCase();

        const matches =
          studentName.includes(q) ||
          univId.includes(q) ||
          room.includes(q) ||
          residencyNum.includes(q) ||
          passportNum.includes(q) ||
          newPassportNum.includes(q) ||
          notes.includes(q) ||
          typeLabel.includes(q) ||
          dynData.includes(q);

        if (!matches) return false;
      }

      return true;
    });
  }, [
    rows,
    filterStatus,
    categoryFilter,
    filterType,
    searchQuery,
    isStaff,
    canReadDocs,
    canProcessDocs,
    canExportDocs,
    canManageTravel,
    canDormSettings,
    user,
    getStudentForDoc,
    kpiFilter,
    requestScope,
    t,
  ]);

  const exportRequestsCsv = async () => {
    if (isStaff) {
      setExportingCsv(true);
      try {
        const params: Record<string, string> = {
          lang: lang === "ar" ? "ar" : "en",
        };
        if (filterStatus !== "ALL") {
          params.status = filterStatus.toUpperCase();
        } else if (kpiFilter === "OPEN") {
          params.status = "PENDING,IN_PROGRESS";
        } else if (requestScope === "active") {
          params.status = "PENDING,APPROVED,IN_PROGRESS";
        }
        if (categoryFilter !== "all") {
          params.category = categoryFilter;
        }
        if (filterType !== "all" && filterType !== "ALL") {
          const isDocTypeId = documentTypes.some((dt) => dt.id === filterType);
          if (isDocTypeId) {
            params.documentTypeId = filterType;
          } else {
            params.code = filterType;
          }
        }
        if (searchQuery.trim()) {
          params.search = searchQuery.trim();
        }

        const res = await api.get("/documents/export", {
          params,
          responseType: "blob",
        });
        const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `student-services-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(t("doc_export_success"));
      } catch (e) {
        toast.error(formatApiError(axios.isAxiosError(e) ? e.response?.data?.detail : undefined));
      } finally {
        setExportingCsv(false);
      }
      return;
    }

    if (filteredRows.length === 0) {
      toast.error(t("doc_dir_no_rows_export"));
      return;
    }
    try {
      const headers = [
        t("student"),
        t("room"),
        t("request_type"),
        t("status"),
        t("notes"),
        t("admin_note"),
        t("created_at"),
      ];
      const lines = [
        headers.map(sanitizeCsvCell).join(","),
        ...filteredRows.map((r) => {
          const s = getStudentForDoc(r);
          const room = s?.roomNumber || s?.room_number || "";
          return [
            r.user_name,
            room,
            t(r.request_type),
            t(r.status.toLowerCase()),
            r.notes || "",
            r.admin_note || "",
            r.created_at ? String(r.created_at).slice(0, 10) : "",
          ]
            .map(sanitizeCsvCell)
            .join(",");
        }),
      ];
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `uoh-dorm-document-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        t("doc_dir_csv_downloaded")
          .replace("{label}", t("doc_staff_tab_requests"))
          .replace("{count}", String(filteredRows.length)),
      );
    } catch {
      toast.error(t("doc_dir_csv_failed"));
    }
  };

  const handleHeaderExportCsv = () => {
    if (staffTab === "students" && vaultExporterRef.current) {
      vaultExporterRef.current();
      return;
    }
    void exportRequestsCsv();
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
    isStaff,
    canReadDocs,
    canProcessDocs,
    canExportDocs,
    canManageTravel,
    canDormSettings,
    rows,
    setRows,
    openNew,
    setOpenNew,
    addStudentDocOpen,
    setAddStudentDocOpen,
    edit,
    setEdit,
    saving,
    setSaving,
    exportingCsv,
    updatingDocId,
    quickUpdateStatus,
    requiresResultFileForDoc,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    categoryFilter,
    setCategoryFilter,
    filterType,
    setFilterType,
    typeFilter: filterType,
    setTypeFilter: setFilterType,
    requestScope,
    setRequestScope,
    activeRequestsTotal,
    kpiFilter,
    setKpiFilter,
    toggleKpiFilter,
    resetRequestFilters,
    vaultStatusFilter,
    setVaultStatusFilter,
    staffStats,
    studentStats,
    studentProfile,
    setStudentProfile,
    studentsMap,
    setStudentsMap,
    systemSettings,
    setSystemSettings,
    openPrintSettings,
    setOpenPrintSettings,
    printableDoc,
    setPrintableDoc,
    stipendQmsDialogDoc,
    setStipendQmsDialogDoc,
    stipendQmsPrintJob,
    openStipendQmsPrint,
    handlePrintStipendQms,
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
    handleHeaderExportCsv,
    registerVaultExporter,
    loadStudentProfile,
    patchStudentDocument,
    studentTab,
    setStudentTab,
    staffTab,
    setStaffTab,
    studentsList,
    documentsContext,
    contextLoaded,
    reloadContext,
    preselectedServiceCode,
    preselectedPrefill,
    openNewRequestWithCode,
    clearPreselectedService,
    documentTypes,
    customDocuments,
    addCustomDocument,
    updateCustomDocumentFile,
    deleteCustomDocument,
    createDocumentType,
    updateDocumentType,
    deleteDocumentType,
    loadAllStudentsForStaff,
    submitEdit,
    getStudentForDoc,
    handlePrintDossier,
    filteredRows,
  };
}

export type DocumentsPageState = ReturnType<typeof useDocumentsPage>;
