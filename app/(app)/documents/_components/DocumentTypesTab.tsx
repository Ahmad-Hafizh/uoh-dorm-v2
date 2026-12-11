"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { FilterPopover } from "@/components/shared/FilterPopover";
import { EmptyState } from "@/components/shared/EmptyState";
import { Layers, Link2, Loader2, Lock, Pencil, Plus, Search, Trash2, Unlock } from "lucide-react";
import {
  SERVICE_CATEGORIES,
  getServiceMeta,
  type ServiceCategory,
} from "@/lib/documents/service-registry";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentTypeItem } from "../_lib/types";

const BUILTIN_PREVIEW: DocumentTypeItem[] = [
  {
    id: "sys-passport",
    code: "PASSPORT",
    nameEn: "Passport",
    nameAr: "جواز السفر",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: true,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: true,
    requiresResultFile: false,
    hasNumber: true,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: true,
  },
  {
    id: "sys-residency",
    code: "RESIDENCY",
    nameEn: "Iqomah / Student Visa",
    nameAr: "الإقامة / فيزا الطالب",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: true,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: true,
    hasIssueDate: false,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "sys-univ-card",
    code: "UNIVERSITY_CARD",
    nameEn: "University Card",
    nameAr: "البطاقة الجامعية",
    isSystem: true,
    active: true,
    canSelfUpload: true,
    canRequest: false,
    isOpen: true,
    allowMultiple: false,
    savesToVault: true,
    hideWhenExpired: false,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: false,
    hasNumber: false,
    hasIssueDate: true,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "sys-exit-reentry",
    code: "EXIT_REENTRY_VISA",
    nameEn: "Exit / Re-Entry Visa",
    nameAr: "تأشيرة خروج وعودة",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: true,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: true,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: true,
    hasIssuedBy: false,
  },
  {
    id: "sys-enrollment",
    code: "LETTER_OF_ENROLLMENT",
    nameEn: "Letter of Enrollment",
    nameAr: "خطاب تعريف / قيد",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: true,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
  {
    id: "sys-ticket",
    code: "RETURN_TICKET",
    nameEn: "Return Ticket",
    nameAr: "تذكرة سفر",
    isSystem: true,
    active: true,
    canSelfUpload: false,
    canRequest: true,
    isOpen: false,
    allowMultiple: true,
    savesToVault: true,
    hideWhenExpired: true,
    iqomahOnly: false,
    requiresAttachment: false,
    requiresResultFile: true,
    hasNumber: false,
    hasIssueDate: false,
    hasExpiryDate: false,
    hasIssuedBy: false,
  },
];

interface TypeFormState {
  id?: string;
  nameEn: string;
  nameAr: string;
  category: ServiceCategory;
  sortOrder: number;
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
}

const EMPTY_FORM: TypeFormState = {
  nameEn: "",
  nameAr: "",
  category: "GENERAL",
  sortOrder: 100,
  canSelfUpload: true,
  canRequest: true,
  allowMultiple: true,
  savesToVault: true,
  hideWhenExpired: false,
  iqomahOnly: false,
  requiresAttachment: false,
  requiresResultFile: false,
  hasNumber: false,
  hasIssueDate: false,
  hasExpiryDate: true,
  hasIssuedBy: false,
};

function CapabilityBadges({ dt, t }: { dt: DocumentTypeItem; t: (key: string) => string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {dt.canSelfUpload && (
        <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-0.5 type-badge font-medium text-blue-700">
          {t("doc_types_badge_self_upload")}
        </span>
      )}
      {dt.canRequest && (
        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-0.5 type-badge font-medium text-emerald-700">
          {t("doc_types_badge_requestable")}
        </span>
      )}
      {dt.canRequest && dt.savesToVault && (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 type-badge font-medium text-slate-600">
          {t("doc_types_badge_auto_vault")}
        </span>
      )}
      {dt.hideWhenExpired && (
        <span className="inline-flex items-center rounded-full border border-purple-200 bg-purple-50/80 px-2.5 py-0.5 type-badge font-medium text-purple-700">
          {t("doc_types_badge_auto_hide")}
        </span>
      )}
      {dt.iqomahOnly && (
        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 type-badge font-medium text-amber-800">
          {t("doc_types_badge_iqomah_only")}
        </span>
      )}
    </div>
  );
}

/**
 * Admin / Staff Tab 3: Document Types Catalog (v2.1).
 * Unified workspace card with Search + FilterPopover + '+ Add Document Type' modal CTA,
 * putting the catalog table (including Return Ticket's Request Window toggle) cleanly above the fold.
 */
export function DocumentTypesTab({ state }: { state: DocumentsPageState }) {
  const { lang, t, user, documentTypes, createDocumentType, updateDocumentType, deleteDocumentType } =
    state;
  const isAdmin = !!user && user.role === "admin";
  const ar = lang === "ar";
  const list = documentTypes.length > 0 ? documentTypes : BUILTIN_PREVIEW;
  const isPreview = documentTypes.length === 0;

  const [search, setSearch] = useState("");
  const [capFilter, setCapFilter] = useState<"all" | "self_upload" | "requestable" | "open">("all");
  const [formModal, setFormModal] = useState<TypeFormState | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [typeToDelete, setTypeToDelete] = useState<DocumentTypeItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((dt) => {
      if (capFilter === "self_upload" && !dt.canSelfUpload) return false;
      if (capFilter === "requestable" && !dt.canRequest) return false;
      if (capFilter === "open" && !(dt.canRequest && dt.isOpen)) return false;
      if (!q) return true;
      return [dt.nameEn, dt.nameAr, dt.code].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [list, search, capFilter]);

  const groupedSections = useMemo(() => {
    const byCat = new Map<ServiceCategory, DocumentTypeItem[]>();
    for (const cat of SERVICE_CATEGORIES) {
      byCat.set(cat.key, []);
    }
    const vaultOnly: DocumentTypeItem[] = [];

    const sorted = [...filteredList].sort(
      (a, b) =>
        (a.sortOrder ?? 100) - (b.sortOrder ?? 100) || a.nameEn.localeCompare(b.nameEn),
    );

    for (const dt of sorted) {
      if (!dt.canRequest) {
        vaultOnly.push(dt);
        continue;
      }
      const rawCat = (
        dt.category ||
        getServiceMeta(dt.code)?.category ||
        "GENERAL"
      ).toUpperCase() as ServiceCategory;
      const bucket = byCat.get(rawCat) ?? byCat.get("GENERAL")!;
      bucket.push(dt);
    }

    const sections: Array<{ key: string; label: string; items: DocumentTypeItem[] }> = [];
    for (const cat of SERVICE_CATEGORIES) {
      const items = byCat.get(cat.key) ?? [];
      if (items.length > 0) {
        sections.push({ key: cat.key, label: t(cat.i18nKey), items });
      }
    }
    if (vaultOnly.length > 0) {
      sections.push({
        key: "VAULT_ONLY",
        label: t("doc_types_vault_only_group"),
        items: vaultOnly,
      });
    }
    return sections;
  }, [filteredList, t]);

  const handleCopyShortcut = async (dt: DocumentTypeItem) => {
    const label = ar ? dt.nameAr || dt.nameEn : dt.nameEn;
    const url = `${window.location.origin}/documents?request=${encodeURIComponent(dt.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("doc_types_shortcut_copied").replace("{label}", label));
    } catch {
      toast.error(t("doc_types_shortcut_copy_failed"));
    }
  };

  const systemCount = list.filter((d) => d.isSystem).length;
  const customCount = list.length - systemCount;

  const openEditModal = (dt: DocumentTypeItem) => {
    const rawCat = (
      dt.category ||
      getServiceMeta(dt.code)?.category ||
      "GENERAL"
    ).toUpperCase() as ServiceCategory;
    const validCat: ServiceCategory = SERVICE_CATEGORIES.some((c) => c.key === rawCat)
      ? rawCat
      : "GENERAL";
    setFormModal({
      id: dt.id,
      nameEn: dt.nameEn,
      nameAr: dt.nameAr ?? "",
      category: validCat,
      sortOrder: typeof dt.sortOrder === "number" ? dt.sortOrder : 100,
      canSelfUpload: dt.canSelfUpload,
      canRequest: dt.canRequest,
      allowMultiple: dt.allowMultiple,
      savesToVault: dt.savesToVault,
      hideWhenExpired: dt.hideWhenExpired,
      iqomahOnly: dt.iqomahOnly,
      requiresAttachment: dt.requiresAttachment,
      requiresResultFile: dt.requiresResultFile,
      hasNumber: dt.hasNumber,
      hasIssueDate: dt.hasIssueDate,
      hasExpiryDate: dt.hasExpiryDate,
      hasIssuedBy: dt.hasIssuedBy,
    });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModal) return;
    if (!formModal.nameEn.trim()) {
      toast.error(t("doc_types_enter_en_name"));
      return;
    }
    if (!formModal.canSelfUpload && !formModal.canRequest) {
      toast.error(t("doc_types_enable_one"));
      return;
    }
    setSavingForm(true);
    try {
      const safeSortOrder = Number.isFinite(formModal.sortOrder)
        ? Math.max(0, Math.min(10000, Math.round(formModal.sortOrder)))
        : 100;
      const payload = {
        nameEn: formModal.nameEn.trim(),
        nameAr: formModal.nameAr.trim() || null,
        category: formModal.category,
        sortOrder: safeSortOrder,
        canSelfUpload: formModal.canSelfUpload,
        canRequest: formModal.canRequest,
        allowMultiple: formModal.allowMultiple,
        savesToVault: formModal.savesToVault,
        hideWhenExpired: formModal.hideWhenExpired,
        iqomahOnly: formModal.iqomahOnly,
        requiresAttachment: formModal.requiresAttachment,
        requiresResultFile: formModal.requiresResultFile,
        hasNumber: formModal.hasNumber,
        hasIssueDate: formModal.hasIssueDate,
        hasExpiryDate: formModal.hasExpiryDate,
        hasIssuedBy: formModal.hasIssuedBy,
      };
      const ok = formModal.id
        ? await updateDocumentType(formModal.id, payload)
        : await createDocumentType(payload);
      if (ok) setFormModal(null);
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!typeToDelete) return;
    setDeleting(true);
    try {
      await deleteDocumentType(typeToDelete.id);
      setTypeToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="overflow-hidden rounded-card border border-border bg-white shadow-card print:hidden"
      data-testid="document-types-tab"
    >
      {/* Unified Toolbar: Search + FilterPopover + '+ Add Document Type' CTA */}
      <div className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
        <div className="flex items-center gap-2 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("doc_types_search_placeholder")}
              data-testid="doc-types-search"
              className="h-10 sm:h-9 w-full rounded-full border border-transparent bg-slate-100/80 ps-9 pe-4 type-control text-slate-900 placeholder:text-slate-500 transition-colors focus:border-slate-200 focus:bg-white focus:outline-none"
            />
          </div>

          <FilterPopover
            activeCount={capFilter !== "all" ? 1 : 0}
            onReset={() => setCapFilter("all")}
            testId="doc-types-filter-popover"
          >
            <div className="space-y-1.5">
              <label className="type-label font-medium text-slate-600">
                {t("doc_types_col_capabilities")}
              </label>
              <Select
                value={capFilter}
                onValueChange={(v) =>
                  setCapFilter(v as "all" | "self_upload" | "requestable" | "open")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("doc_types_filter_all")}</SelectItem>
                  <SelectItem value="self_upload">{t("doc_types_filter_self_upload")}</SelectItem>
                  <SelectItem value="requestable">{t("doc_types_filter_requestable")}</SelectItem>
                  <SelectItem value="open">{t("doc_types_filter_window_open")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FilterPopover>
        </div>

        <Button
          type="button"
          variant="pillPrimary"
          disabled={isPreview}
          onClick={() => setFormModal({ ...EMPTY_FORM })}
          className="w-full sm:w-auto gap-1.5 shrink-0"
          data-testid="add-document-type-btn"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t("doc_types_add_btn")}</span>
        </Button>
      </div>

      {filteredList.length === 0 ? (
        <div className="px-4 pb-6 pt-2 sm:px-6">
          <EmptyState
            icon={Layers}
            title={t("no_data")}
            description={t("doc_types_add_desc")}
          />
        </div>
      ) : (
        <>
          {/* Mobile Stacked Catalog List (< md), Grouped by Category + Vault-Only */}
          <div className="divide-y divide-slate-100 md:hidden">
            {groupedSections.map((section) => (
              <div key={section.key} className="divide-y divide-slate-100">
                <div className="flex items-center justify-between gap-2 bg-slate-50/90 px-4 py-2.5 border-y border-slate-100">
                  <span className="type-label font-bold text-slate-800">{section.label}</span>
                  <span
                    dir="ltr"
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-2 type-badge font-semibold text-slate-600 border border-slate-200 tabular-nums"
                  >
                    {section.items.length}
                  </span>
                </div>
                {section.items.map((dt) => (
                  <div key={dt.id} className="space-y-3 px-4 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="type-body font-semibold text-slate-900">
                            {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                          </span>
                          {dt.isSystem && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 type-badge font-medium text-slate-600">
                              {t("doc_types_system_badge")}
                            </span>
                          )}
                        </div>
                        <div className="type-meta text-slate-500 mt-0.5">
                          {ar ? dt.nameEn : dt.nameAr || dt.code}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {dt.canRequest && (
                          <button
                            type="button"
                            onClick={() => void handleCopyShortcut(dt)}
                            title={t("doc_types_copy_shortcut")}
                            aria-label={t("doc_types_copy_shortcut")}
                            data-testid={`copy-shortcut-mobile-${dt.code.toLowerCase()}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-primary"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isPreview}
                          onClick={() => openEditModal(dt)}
                          title={t("edit")}
                          aria-label={t("edit")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!dt.isSystem && isAdmin && (
                          <button
                            type="button"
                            disabled={isPreview}
                            onClick={() => setTypeToDelete(dt)}
                            title={t("delete")}
                            aria-label={t("delete")}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <CapabilityBadges dt={dt} t={t} />

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={dt.canRequest && dt.isOpen}
                          disabled={isPreview}
                          onCheckedChange={(checked) =>
                            updateDocumentType(dt.id, {
                              isOpen: checked,
                              ...(checked && !dt.canRequest ? { canRequest: true } : {}),
                            })
                          }
                          aria-label={t("doc_types_col_window")}
                          data-testid={`window-switch-mobile-${dt.code.toLowerCase()}`}
                        />
                        <span
                          className={`inline-flex items-center gap-1 type-meta font-medium ${
                            dt.canRequest && dt.isOpen ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {dt.canRequest && dt.isOpen ? (
                            <>
                              <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                              {t("doc_types_open")}
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5 text-amber-600" />
                              {t("doc_types_closed")}
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="type-meta text-slate-500">{t("doc_types_col_active")}</span>
                        <Switch
                          checked={dt.active}
                          disabled={isPreview}
                          onCheckedChange={(active) => updateDocumentType(dt.id, { active })}
                          aria-label={t("doc_types_col_active")}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Desktop 5-Column Catalog Table (>= md), Grouped by Category + Vault-Only */}
          <div className="hidden md:block px-6 space-y-5 pb-4">
            {groupedSections.map((section) => (
              <div key={section.key} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="type-label font-bold text-slate-800">{section.label}</span>
                    <span
                      dir="ltr"
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-2 type-badge font-semibold text-slate-600 tabular-nums"
                    >
                      {section.items.length}
                    </span>
                  </div>
                </div>

                <table className="w-full border-collapse text-start">
                  <thead>
                    <tr className="bg-slate-50/90 text-slate-500">
                      <th className="py-2.5 ps-4 pe-3 rounded-s-xl font-semibold type-label whitespace-nowrap">
                        {t("doc_types_col_type")}
                      </th>
                      <th className="px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_types_col_capabilities")}
                      </th>
                      <th className="px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_types_col_window")}
                      </th>
                      <th className="px-3 py-2.5 font-semibold type-label whitespace-nowrap">
                        {t("doc_types_col_active")}
                      </th>
                      <th className="py-2.5 ps-3 pe-4 rounded-e-xl text-end font-semibold type-label whitespace-nowrap">
                        {t("actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {section.items.map((dt) => (
                      <tr key={dt.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="py-3.5 ps-4 pe-3 align-middle">
                          <div className="flex items-center gap-2">
                            <span className="type-body font-semibold text-slate-900">
                              {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                            </span>
                            {dt.isSystem && (
                              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 type-badge font-medium text-slate-600">
                                {t("doc_types_system_badge")}
                              </span>
                            )}
                          </div>
                          <div className="type-meta text-slate-500 mt-0.5">
                            {ar ? dt.nameEn : dt.nameAr || dt.code}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-middle">
                          <CapabilityBadges dt={dt} t={t} />
                        </td>

                        <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Switch
                              checked={dt.canRequest && dt.isOpen}
                              disabled={isPreview}
                              onCheckedChange={(checked) =>
                                updateDocumentType(dt.id, {
                                  isOpen: checked,
                                  ...(checked && !dt.canRequest ? { canRequest: true } : {}),
                                })
                              }
                              aria-label={t("doc_types_col_window")}
                              data-testid={`window-switch-${dt.code.toLowerCase()}`}
                            />
                            <span
                              className={`inline-flex items-center gap-1 type-meta font-medium ${
                                dt.canRequest && dt.isOpen ? "text-emerald-700" : "text-amber-700"
                              }`}
                            >
                              {dt.canRequest && dt.isOpen ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                                  {t("doc_types_open")}
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                                  {t("doc_types_closed")}
                                </>
                              )}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-middle">
                          <Switch
                            checked={dt.active}
                            disabled={isPreview}
                            onCheckedChange={(active) => updateDocumentType(dt.id, { active })}
                            aria-label={t("doc_types_col_active")}
                          />
                        </td>

                        <td className="py-3.5 ps-3 pe-4 align-middle text-end whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {dt.canRequest && (
                              <button
                                type="button"
                                onClick={() => void handleCopyShortcut(dt)}
                                title={t("doc_types_copy_shortcut")}
                                aria-label={t("doc_types_copy_shortcut")}
                                data-testid={`copy-shortcut-${dt.code.toLowerCase()}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-primary"
                              >
                                <Link2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isPreview}
                              onClick={() => openEditModal(dt)}
                              title={t("edit")}
                              aria-label={t("edit")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!dt.isSystem && isAdmin && (
                              <button
                                type="button"
                                disabled={isPreview}
                                onClick={() => setTypeToDelete(dt)}
                                title={t("delete")}
                                aria-label={t("delete")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 px-4 py-3.5 sm:px-6">
            <span className="type-meta text-slate-500 tabular-nums">
              {t("doc_types_summary")
                .replace("{total}", String(list.length))
                .replace("{system}", String(systemCount))
                .replace("{custom}", String(customCount))}
            </span>
          </div>
        </>
      )}

      {/* Shared Add / Edit Document Type Modal (size="lg") */}
      <Dialog
        open={!!formModal}
        onOpenChange={(open) => !savingForm && !open && setFormModal(null)}
      >
        <DialogContent size="lg" data-testid="document-type-form-dialog">
          <DialogHeader>
            <DialogTitle className="type-section-title font-bold text-slate-900">
              {formModal?.id ? t("doc_types_edit_title") : t("doc_types_add_btn")}
            </DialogTitle>
            <DialogDescription className="type-meta text-slate-500">
              {formModal?.id ? t("doc_types_edit_desc") : t("doc_types_add_desc")}
            </DialogDescription>
          </DialogHeader>

          {formModal && (
            <form onSubmit={handleSubmitForm} className="space-y-5 pt-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="type-label text-slate-700">
                    {t("doc_types_en_name")} <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    dir="ltr"
                    required
                    value={formModal.nameEn}
                    onChange={(e) => setFormModal({ ...formModal, nameEn: e.target.value })}
                    placeholder={t("doc_types_en_placeholder")}
                    className="text-start"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="type-label text-slate-700">{t("doc_types_ar_name")}</Label>
                  <Input
                    dir="rtl"
                    value={formModal.nameAr}
                    onChange={(e) => setFormModal({ ...formModal, nameAr: e.target.value })}
                    placeholder={t("doc_types_ar_placeholder")}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="type-label text-slate-700">{t("doc_types_category")}</Label>
                  <Select
                    value={formModal.category}
                    onValueChange={(v) =>
                      setFormModal({ ...formModal, category: v as ServiceCategory })
                    }
                  >
                    <SelectTrigger data-testid="doc-type-category-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.key} value={cat.key}>
                          {t(cat.i18nKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="type-label text-slate-700">{t("doc_types_sort_order")}</Label>
                  <Input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={10000}
                    value={formModal.sortOrder}
                    onChange={(e) =>
                      setFormModal({
                        ...formModal,
                        sortOrder: Number.isNaN(e.target.valueAsNumber)
                          ? 0
                          : e.target.valueAsNumber,
                      })
                    }
                    className="text-start tabular-nums"
                    data-testid="doc-type-sort-order-input"
                  />
                </div>
              </div>

              {/* Group 1: Permissions & Access */}
              <div className="space-y-2">
                <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                  {t("doc_types_group_access")}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_self_upload")}</span>
                    <Switch
                      checked={formModal.canSelfUpload}
                      onCheckedChange={(v) => setFormModal({ ...formModal, canSelfUpload: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_requestable")}</span>
                    <Switch
                      checked={formModal.canRequest}
                      onCheckedChange={(v) => setFormModal({ ...formModal, canRequest: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_iqomah_only")}</span>
                    <Switch
                      checked={formModal.iqomahOnly}
                      onCheckedChange={(v) => setFormModal({ ...formModal, iqomahOnly: v })}
                    />
                  </label>
                </div>
              </div>

              {/* Group 2: Vault Behavior */}
              <div className="space-y-2">
                <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                  {t("doc_types_group_vault")}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_saves_to_vault")}</span>
                    <Switch
                      checked={formModal.savesToVault}
                      onCheckedChange={(v) => setFormModal({ ...formModal, savesToVault: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_hide_expired")}</span>
                    <Switch
                      checked={formModal.hideWhenExpired}
                      onCheckedChange={(v) => setFormModal({ ...formModal, hideWhenExpired: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_allow_multiple")}</span>
                    <Switch
                      checked={formModal.allowMultiple}
                      onCheckedChange={(v) => setFormModal({ ...formModal, allowMultiple: v })}
                    />
                  </label>
                </div>
              </div>

              {/* Group 3: Metadata & Attachments */}
              <div className="space-y-2">
                <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                  {t("doc_types_group_fields")}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_has_number")}</span>
                    <Switch
                      checked={formModal.hasNumber}
                      onCheckedChange={(v) => setFormModal({ ...formModal, hasNumber: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_has_expiry")}</span>
                    <Switch
                      checked={formModal.hasExpiryDate}
                      onCheckedChange={(v) => setFormModal({ ...formModal, hasExpiryDate: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_requires_attachment")}</span>
                    <Switch
                      checked={formModal.requiresAttachment}
                      onCheckedChange={(v) =>
                        setFormModal({ ...formModal, requiresAttachment: v })
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 type-label cursor-pointer">
                    <span>{t("doc_types_requires_result")}</span>
                    <Switch
                      checked={formModal.requiresResultFile}
                      onCheckedChange={(v) =>
                        setFormModal({ ...formModal, requiresResultFile: v })
                      }
                    />
                  </label>
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormModal(null)}
                  disabled={savingForm}
                  className="w-full sm:w-auto"
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  className="w-full sm:w-auto gap-1.5"
                  disabled={
                    savingForm ||
                    !formModal.nameEn.trim() ||
                    (!formModal.canSelfUpload && !formModal.canRequest)
                  }
                >
                  {savingForm && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{formModal.id ? t("save") : t("doc_types_add_to_catalog")}</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Custom Type Confirmation */}
      <ConfirmDialog
        open={!!typeToDelete}
        onOpenChange={(open) => !open && setTypeToDelete(null)}
        title={t("delete")}
        description={
          typeToDelete
            ? `${ar ? typeToDelete.nameAr || typeToDelete.nameEn : typeToDelete.nameEn}`
            : ""
        }
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
