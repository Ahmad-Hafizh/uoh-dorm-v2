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
  Dialog,
  DialogContent,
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
      toast.error(ar ? "يرجى إدخال الاسم بالإنجليزية" : "Please enter an English name");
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
      toast.error(ar ? "يرجى إدخال الاسم بالإنجليزية" : "Please enter an English name");
      return;
    }
    if (!canSelfUpload && !canRequest) {
      toast.error(
        ar
          ? "يجب تفعيل خيار واحد على الأقل (رفع ذاتي أو قابل للطلب)"
          : "Enable at least Self-upload or Requestable",
      );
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
      <Card className="rounded-xl border-slate-200/80 bg-white p-5 shadow-xs">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {ar ? "إضافة نوع مستند أو طلب جديد" : "Add Document / Request Type"}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {ar
                  ? "يمكن أن يكون النوع متاحًا للرفع من الطالب، أو للطلب من الإدارة، أو كليهما."
                  : "Configure whether students can self-upload it, request it from staff, or both."}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">
                {ar ? "الاسم بالإنجليزية" : "English Name"}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Medical Insurance, Housing Certificate"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{ar ? "الاسم بالعربية" : "Arabic Name"}</Label>
              <Input
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: التأمين الطبي، شهادة السكن"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 pt-1">
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "رفع مباشر من الطالب" : "Student self-upload"}</span>
              <Switch checked={canSelfUpload} onCheckedChange={setCanSelfUpload} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "متاح كطلب من الإدارة" : "Requestable (Order)"}</span>
              <Switch checked={canRequest} onCheckedChange={setCanRequest} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "حفظ النتيجة في مستندات الطالب" : "Auto-save result to vault"}</span>
              <Switch checked={savesToVault} onCheckedChange={setSavesToVault} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "إخفاء تلقائي عند الانتهاء" : "Disappear when expired"}</span>
              <Switch checked={hideWhenExpired} onCheckedChange={setHideWhenExpired} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "السماح بعدة نسخ" : "Allow multiple copies"}</span>
              <Switch checked={allowMultiple} onCheckedChange={setAllowMultiple} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "لحاملي الإقامة فقط" : "Iqomah holders only"}</span>
              <Switch checked={iqomahOnly} onCheckedChange={setIqomahOnly} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "يتضمن رقمًا / تاريخ انتهاء" : "Has expiry date"}</span>
              <Switch checked={hasExpiryDate} onCheckedChange={setHasExpiryDate} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "يتضمن رقم مستند" : "Has document number"}</span>
              <Switch checked={hasNumber} onCheckedChange={setHasNumber} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "يتطلب مرفقًا عند الطلب" : "Requires attachment"}</span>
              <Switch checked={requiresAttachment} onCheckedChange={setRequiresAttachment} />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
              <span>{ar ? "يتطلب ملف نتيجة PDF" : "Requires result PDF"}</span>
              <Switch checked={requiresResultFile} onCheckedChange={setRequiresResultFile} />
            </label>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={saving || !nameEn.trim() || (!canSelfUpload && !canRequest)}
              className="gap-1.5 h-9 rounded-lg text-xs"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{ar ? "إضافة للكتالوج" : t("add")}</span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Catalog Table */}
      <Card className="rounded-xl border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-slate-600 text-xs">
              <tr>
                <th className="text-start px-4 py-3 font-medium">
                  {ar ? "النوع" : "Document / Service Type"}
                </th>
                <th className="text-start px-4 py-3 font-medium">
                  {ar ? "الصلاحيات والخصائص" : "Capabilities"}
                </th>
                <th className="text-start px-4 py-3 font-medium">
                  {ar ? "نافذة الطلب" : "Request Window"}
                </th>
                <th className="text-start px-4 py-3 font-medium">
                  {ar ? "مفعّل" : "Active"}
                </th>
                <th className="text-end px-4 py-3 font-medium">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((dt) => (
                <tr key={dt.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900 text-[13px]">
                        {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                      </span>
                      {dt.isSystem && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {ar ? "أساسي" : "System"}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {ar ? dt.nameEn : dt.nameAr || dt.code}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {dt.canSelfUpload && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-blue-200 bg-blue-50/70 text-blue-700"
                        >
                          {ar ? "رفع ذاتي" : "Self-upload"}
                        </Badge>
                      )}
                      {dt.canRequest && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-emerald-200 bg-emerald-50/70 text-emerald-700"
                        >
                          {ar ? "قابل للطلب" : "Requestable"}
                        </Badge>
                      )}
                      {dt.canRequest && dt.savesToVault && (
                        <Badge variant="secondary" className="text-[10px]">
                          {ar ? "حفظ تلقائي بالملف" : "Auto-to-Vault"}
                        </Badge>
                      )}
                      {dt.hideWhenExpired && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-purple-200 bg-purple-50/70 text-purple-700"
                        >
                          {ar ? "يختفي عند الانتهاء" : "Auto-hide on expiry"}
                        </Badge>
                      )}
                      {dt.iqomahOnly && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-amber-200 bg-amber-50 text-amber-800"
                        >
                          {ar ? "إقامة فقط" : "Iqomah only"}
                        </Badge>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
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
                      />
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                        {dt.canRequest && dt.isOpen ? (
                          <>
                            <Unlock className="h-3 w-3 text-emerald-600" />
                            {ar ? "مفتوح" : "Open"}
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3 text-amber-600" />
                            {ar ? "مغلق" : "Closed"}
                          </>
                        )}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <Switch
                      checked={dt.active}
                      disabled={isPreview}
                      onCheckedChange={(active) => updateDocumentType(dt.id, { active })}
                    />
                  </td>

                  <td className="px-4 py-3.5 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPreview}
                        className="h-8 w-8 text-slate-600 hover:text-slate-900"
                        onClick={() => setEditing({ ...dt })}
                        title={t("edit")}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {!dt.isSystem && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={isPreview}
                          className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => deleteDocumentType(dt.id)}
                          title={t("delete")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Document Type Dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => !savingEdit && !open && setEditing(null)}>
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">
              {ar ? "تعديل نوع المستند / الطلب" : "Edit Document / Request Type"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4 pt-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {ar ? "الاسم بالإنجليزية" : "English Name"}{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    required
                    value={editing.nameEn}
                    onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{ar ? "الاسم بالعربية" : "Arabic Name"}</Label>
                  <Input
                    value={editing.nameAr ?? ""}
                    onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "رفع مباشر من الطالب" : "Student self-upload"}</span>
                  <Switch
                    checked={editing.canSelfUpload}
                    onCheckedChange={(v) => setEditing({ ...editing, canSelfUpload: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "متاح كطلب من الإدارة" : "Requestable (Order)"}</span>
                  <Switch
                    checked={editing.canRequest}
                    onCheckedChange={(v) => setEditing({ ...editing, canRequest: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "حفظ النتيجة في مستندات الطالب" : "Auto-save result to vault"}</span>
                  <Switch
                    checked={editing.savesToVault}
                    onCheckedChange={(v) => setEditing({ ...editing, savesToVault: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "إخفاء تلقائي عند الانتهاء" : "Disappear when expired"}</span>
                  <Switch
                    checked={editing.hideWhenExpired}
                    onCheckedChange={(v) => setEditing({ ...editing, hideWhenExpired: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "السماح بعدة نسخ" : "Allow multiple copies"}</span>
                  <Switch
                    checked={editing.allowMultiple}
                    onCheckedChange={(v) => setEditing({ ...editing, allowMultiple: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "لحاملي الإقامة فقط" : "Iqomah holders only"}</span>
                  <Switch
                    checked={editing.iqomahOnly}
                    onCheckedChange={(v) => setEditing({ ...editing, iqomahOnly: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "يتضمن رقم مستند" : "Has document number"}</span>
                  <Switch
                    checked={editing.hasNumber}
                    onCheckedChange={(v) => setEditing({ ...editing, hasNumber: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "يتضمن تاريخ انتهاء" : "Has expiry date"}</span>
                  <Switch
                    checked={editing.hasExpiryDate}
                    onCheckedChange={(v) => setEditing({ ...editing, hasExpiryDate: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "يتطلب مرفقًا عند الطلب" : "Requires attachment"}</span>
                  <Switch
                    checked={editing.requiresAttachment}
                    onCheckedChange={(v) => setEditing({ ...editing, requiresAttachment: v })}
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs cursor-pointer">
                  <span>{ar ? "يتطلب ملف نتيجة PDF" : "Requires result PDF"}</span>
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
                >
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={savingEdit || !editing.nameEn.trim()}>
                  {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
