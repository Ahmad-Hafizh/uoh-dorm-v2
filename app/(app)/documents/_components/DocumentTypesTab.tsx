"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, Lock, Unlock, Pencil } from "lucide-react";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentTypeItem } from "../_lib/types";

/** Fallback built-in catalog preview shown before /api/document-types is connected. */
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

function CapabilityBadges({
  dt,
  t,
}: {
  dt: DocumentTypeItem;
  t: (key: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {dt.canSelfUpload && (
        <Badge
          variant="outline"
          className="rounded-full text-[10px] border-blue-200 bg-blue-50/70 text-blue-700"
        >
          {t("doc_types_badge_self_upload")}
        </Badge>
      )}
      {dt.canRequest && (
        <Badge
          variant="outline"
          className="rounded-full text-[10px] border-emerald-200 bg-emerald-50/70 text-emerald-700"
        >
          {t("doc_types_badge_requestable")}
        </Badge>
      )}
      {dt.canRequest && dt.savesToVault && (
        <Badge variant="secondary" className="rounded-full text-[10px]">
          {t("doc_types_badge_auto_vault")}
        </Badge>
      )}
      {dt.hideWhenExpired && (
        <Badge
          variant="outline"
          className="rounded-full text-[10px] border-purple-200 bg-purple-50/70 text-purple-700"
        >
          {t("doc_types_badge_auto_hide")}
        </Badge>
      )}
      {dt.iqomahOnly && (
        <Badge
          variant="outline"
          className="rounded-full text-[10px] border-amber-200 bg-amber-50 text-amber-800"
        >
          {t("doc_types_badge_iqomah_only")}
        </Badge>
      )}
    </div>
  );
}

/**
 * Admin / Staff Tab 3: Unified Document & Request Types Catalog.
 * Manages all catalog items in one place (upload-only, request-only, or both).
 */
export function DocumentTypesTab({ state }: { state: DocumentsPageState }) {
  const { lang, t, documentTypes, createDocumentType, updateDocumentType, deleteDocumentType } =
    state;
  const ar = lang === "ar";
  const list = documentTypes.length > 0 ? documentTypes : BUILTIN_PREVIEW;
  const isPreview = documentTypes.length === 0;

  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [canSelfUpload, setCanSelfUpload] = useState(true);
  const [canRequest, setCanRequest] = useState(true);
  const [allowMultiple, setAllowMultiple] = useState(true);
  const [savesToVault, setSavesToVault] = useState(true);
  const [hideWhenExpired, setHideWhenExpired] = useState(false);
  const [iqomahOnly, setIqomahOnly] = useState(false);
  const [requiresAttachment, setRequiresAttachment] = useState(false);
  const [requiresResultFile, setRequiresResultFile] = useState(false);
  const [hasNumber, setHasNumber] = useState(false);
  const [hasExpiryDate, setHasExpiryDate] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit existing type modal state (works for both System and custom types)
  const [editing, setEditing] = useState<DocumentTypeItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.nameEn.trim()) {
      toast.error(t("doc_types_enter_en_name"));
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateDocumentType(editing.id, {
        nameEn: editing.nameEn.trim(),
        nameAr: editing.nameAr?.trim() || null,
        canSelfUpload: editing.canSelfUpload,
        canRequest: editing.canRequest,
        allowMultiple: editing.allowMultiple,
        savesToVault: editing.savesToVault,
        hideWhenExpired: editing.hideWhenExpired,
        iqomahOnly: editing.iqomahOnly,
        requiresAttachment: editing.requiresAttachment,
        requiresResultFile: editing.requiresResultFile,
        hasNumber: editing.hasNumber,
        hasIssueDate: editing.hasIssueDate,
        hasExpiryDate: editing.hasExpiryDate,
        hasIssuedBy: editing.hasIssuedBy,
      });
      if (ok) setEditing(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) {
      toast.error(t("doc_types_enter_en_name"));
      return;
    }
    if (!canSelfUpload && !canRequest) {
      toast.error(t("doc_types_enable_one"));
      return;
    }
    setSaving(true);
    try {
      const ok = await createDocumentType({
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim() || null,
        canSelfUpload,
        canRequest,
        allowMultiple,
        savesToVault,
        hideWhenExpired,
        iqomahOnly,
        requiresAttachment,
        requiresResultFile,
        hasNumber,
        hasIssueDate: false,
        hasExpiryDate,
        hasIssuedBy: false,
      });
      if (ok) {
        setNameEn("");
        setNameAr("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 print:hidden" data-testid="document-types-tab">
      {/* Add New Unified Type Form */}
      <Card className="p-4 sm:p-6">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                {t("doc_types_add_heading")}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">{t("doc_types_add_desc")}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">
                {t("doc_types_en_name")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                dir="ltr"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={t("doc_types_en_placeholder")}
                className="text-start"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("doc_types_ar_name")}</Label>
              <Input
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder={t("doc_types_ar_placeholder")}
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 pt-1">
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_self_upload")}</span>
              <Switch checked={canSelfUpload} onCheckedChange={setCanSelfUpload} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_requestable")}</span>
              <Switch checked={canRequest} onCheckedChange={setCanRequest} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_saves_to_vault")}</span>
              <Switch checked={savesToVault} onCheckedChange={setSavesToVault} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_hide_expired")}</span>
              <Switch checked={hideWhenExpired} onCheckedChange={setHideWhenExpired} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_allow_multiple")}</span>
              <Switch checked={allowMultiple} onCheckedChange={setAllowMultiple} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_iqomah_only")}</span>
              <Switch checked={iqomahOnly} onCheckedChange={setIqomahOnly} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_has_expiry")}</span>
              <Switch checked={hasExpiryDate} onCheckedChange={setHasExpiryDate} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_has_number")}</span>
              <Switch checked={hasNumber} onCheckedChange={setHasNumber} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_requires_attachment")}</span>
              <Switch checked={requiresAttachment} onCheckedChange={setRequiresAttachment} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{t("doc_types_requires_result")}</span>
              <Switch checked={requiresResultFile} onCheckedChange={setRequiresResultFile} />
            </label>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={saving || !nameEn.trim() || (!canSelfUpload && !canRequest)}
              className="w-full sm:w-auto gap-1.5"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{t("doc_types_add_to_catalog")}</span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Mobile Stacked Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {list.map((dt) => (
          <Card key={dt.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-900 text-sm">
                    {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                  </span>
                  {dt.isSystem && (
                    <Badge variant="secondary" className="rounded-full text-[10px] px-2 py-0">
                      {t("doc_types_system_badge")}
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {ar ? dt.nameEn : dt.nameAr || dt.code}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={isPreview}
                  className="text-slate-600 hover:text-slate-900"
                  onClick={() => setEditing({ ...dt })}
                  title={t("edit")}
                  aria-label={t("edit")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {!dt.isSystem && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={isPreview}
                    className="text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                    onClick={() => deleteDocumentType(dt.id)}
                    title={t("delete")}
                    aria-label={t("delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            <CapabilityBadges dt={dt} t={t} />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs">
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
                />
                <span className="inline-flex items-center gap-1 text-slate-600">
                  {dt.canRequest && dt.isOpen ? (
                    <>
                      <Unlock className="h-3 w-3 text-emerald-600" />
                      {t("doc_types_open")}
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3 text-amber-600" />
                      {t("doc_types_closed")}
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">{t("doc_types_col_active")}</span>
                <Switch
                  checked={dt.active}
                  disabled={isPreview}
                  onCheckedChange={(active) => updateDocumentType(dt.id, { active })}
                  aria-label={t("doc_types_col_active")}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Desktop Catalog Table (>= md) */}
      <Card className="hidden md:block overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("doc_types_col_type")}</TableHead>
              <TableHead>{t("doc_types_col_capabilities")}</TableHead>
              <TableHead>{t("doc_types_col_window")}</TableHead>
              <TableHead>{t("doc_types_col_active")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((dt) => (
              <TableRow key={dt.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 text-[13px]">
                      {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                    </span>
                    {dt.isSystem && (
                      <Badge variant="secondary" className="rounded-full text-[10px] px-2 py-0">
                        {t("doc_types_system_badge")}
                      </Badge>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {ar ? dt.nameEn : dt.nameAr || dt.code}
                  </div>
                </TableCell>

                <TableCell>
                  <CapabilityBadges dt={dt} t={t} />
                </TableCell>

                <TableCell className="whitespace-nowrap">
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
                    />
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      {dt.canRequest && dt.isOpen ? (
                        <>
                          <Unlock className="h-3 w-3 text-emerald-600" />
                          {t("doc_types_open")}
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3 text-amber-600" />
                          {t("doc_types_closed")}
                        </>
                      )}
                    </span>
                  </div>
                </TableCell>

                <TableCell>
                  <Switch
                    checked={dt.active}
                    disabled={isPreview}
                    onCheckedChange={(active) => updateDocumentType(dt.id, { active })}
                    aria-label={t("doc_types_col_active")}
                  />
                </TableCell>

                <TableCell className="text-end">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPreview}
                      className="text-slate-600 hover:text-slate-900"
                      onClick={() => setEditing({ ...dt })}
                      title={t("edit")}
                      aria-label={t("edit")}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    {!dt.isSystem && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPreview}
                        className="text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                        onClick={() => deleteDocumentType(dt.id)}
                        title={t("delete")}
                        aria-label={t("delete")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Edit Document Type Dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => !savingEdit && !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base">{t("doc_types_edit_title")}</DialogTitle>
            <DialogDescription className="sr-only">{t("doc_types_edit_desc")}</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4 pt-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("doc_types_en_name")} <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    dir="ltr"
                    required
                    value={editing.nameEn}
                    onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                    className="text-start"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("doc_types_ar_name")}</Label>
                  <Input
                    dir="rtl"
                    value={editing.nameAr ?? ""}
                    onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_self_upload")}</span>
                  <Switch
                    checked={editing.canSelfUpload}
                    onCheckedChange={(v) => setEditing({ ...editing, canSelfUpload: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_requestable")}</span>
                  <Switch
                    checked={editing.canRequest}
                    onCheckedChange={(v) => setEditing({ ...editing, canRequest: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_saves_to_vault")}</span>
                  <Switch
                    checked={editing.savesToVault}
                    onCheckedChange={(v) => setEditing({ ...editing, savesToVault: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_hide_expired")}</span>
                  <Switch
                    checked={editing.hideWhenExpired}
                    onCheckedChange={(v) => setEditing({ ...editing, hideWhenExpired: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_allow_multiple")}</span>
                  <Switch
                    checked={editing.allowMultiple}
                    onCheckedChange={(v) => setEditing({ ...editing, allowMultiple: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_iqomah_only")}</span>
                  <Switch
                    checked={editing.iqomahOnly}
                    onCheckedChange={(v) => setEditing({ ...editing, iqomahOnly: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_has_number")}</span>
                  <Switch
                    checked={editing.hasNumber}
                    onCheckedChange={(v) => setEditing({ ...editing, hasNumber: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_has_expiry")}</span>
                  <Switch
                    checked={editing.hasExpiryDate}
                    onCheckedChange={(v) => setEditing({ ...editing, hasExpiryDate: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_requires_attachment")}</span>
                  <Switch
                    checked={editing.requiresAttachment}
                    onCheckedChange={(v) => setEditing({ ...editing, requiresAttachment: v })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{t("doc_types_requires_result")}</span>
                  <Switch
                    checked={editing.requiresResultFile}
                    onCheckedChange={(v) => setEditing({ ...editing, requiresResultFile: v })}
                  />
                </label>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditing(null)}
                  disabled={savingEdit}
                  className="w-full sm:w-auto"
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={savingEdit || !editing.nameEn.trim()}
                >
                  {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("save")}</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
