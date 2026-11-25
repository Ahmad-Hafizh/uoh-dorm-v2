"use client";

import { useState } from "react";
import { Layers, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function ManageDocumentTypesDialog({ state }: { state: DocumentsPageState }) {
  const {
    lang,
    t,
    manageTypesOpen,
    setManageTypesOpen,
    ownedDocTypes,
    requestTypes,
    createOwnedDocType,
    toggleOwnedDocType,
    deleteOwnedDocType,
    createRequestType,
    toggleRequestTypeOpen,
    deleteRequestType,
  } = state;

  const ar = lang === "ar";
  const [activeTab, setActiveTab] = useState<"owned" | "requests">("owned");

  // New owned document type form
  const [docNameEn, setDocNameEn] = useState("");
  const [docNameAr, setDocNameAr] = useState("");
  const [hasNumber, setHasNumber] = useState(false);
  const [hasExpiryDate, setHasExpiryDate] = useState(true);
  const [studentCanUpload, setStudentCanUpload] = useState(true);
  const [savingDocType, setSavingDocType] = useState(false);

  // New request type form
  const [reqNameEn, setReqNameEn] = useState("");
  const [reqNameAr, setReqNameAr] = useState("");
  const [iqomahOnly, setIqomahOnly] = useState(false);
  const [requiresAttachment, setRequiresAttachment] = useState(false);
  const [requiresResultFile, setRequiresResultFile] = useState(false);
  const [savingReqType, setSavingReqType] = useState(false);

  const handleAddOwnedType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docNameEn.trim()) return;
    setSavingDocType(true);
    try {
      const ok = await createOwnedDocType({
        nameEn: docNameEn.trim(),
        nameAr: docNameAr.trim() || null,
        hasNumber,
        hasIssueDate: false,
        hasExpiryDate,
        hasIssuedBy: false,
        studentCanUpload,
      });
      if (ok) {
        setDocNameEn("");
        setDocNameAr("");
        setHasNumber(false);
        setHasExpiryDate(true);
        setStudentCanUpload(true);
      }
    } finally {
      setSavingDocType(false);
    }
  };

  const handleAddRequestType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqNameEn.trim()) return;
    setSavingReqType(true);
    try {
      const ok = await createRequestType({
        nameEn: reqNameEn.trim(),
        nameAr: reqNameAr.trim() || null,
        iqomahOnly,
        requiresAttachment,
        requiresResultFile,
      });
      if (ok) {
        setReqNameEn("");
        setReqNameAr("");
        setIqomahOnly(false);
        setRequiresAttachment(false);
        setRequiresResultFile(false);
      }
    } finally {
      setSavingReqType(false);
    }
  };

  return (
    <Dialog open={manageTypesOpen} onOpenChange={setManageTypesOpen}>
      <DialogContent
        className="max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl"
        data-testid="manage-document-types-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Layers className="h-4 w-4 text-primary" />
            <span>{ar ? "إدارة أنواع المستندات والطلبات" : "Manage Document & Request Types"}</span>
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "owned" | "requests")}
          className="space-y-4"
        >
          <TabsList className="grid w-full grid-cols-2 bg-slate-100 p-1 rounded-lg">
            <TabsTrigger value="owned" className="text-xs rounded-md">
              {ar ? "أنواع مستندات الطالب" : "Student Document Types"}
            </TabsTrigger>
            <TabsTrigger value="requests" className="text-xs rounded-md">
              {ar ? "أنواع الطلبات" : "Request Types"}
            </TabsTrigger>
          </TabsList>

          {/* ── Tab 1: Student Owned Document Types ── */}
          <TabsContent value="owned" className="space-y-4">
            <form
              onSubmit={handleAddOwnedType}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-800">
                {ar ? "إضافة نوع مستند جديد" : "Add New Student Document Type"}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">
                    {ar ? "الاسم بالإنجليزية" : "English Name"}{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    required
                    value={docNameEn}
                    onChange={(e) => setDocNameEn(e.target.value)}
                    placeholder="e.g. Medical Insurance"
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{ar ? "الاسم بالعربية" : "Arabic Name"}</Label>
                  <Input
                    value={docNameAr}
                    onChange={(e) => setDocNameAr(e.target.value)}
                    placeholder="مثال: التأمين الطبي"
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={hasNumber} onCheckedChange={setHasNumber} />
                  <span>{ar ? "يتضمن رقمًا" : "Has Number"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={hasExpiryDate} onCheckedChange={setHasExpiryDate} />
                  <span>{ar ? "تاريخ انتهاء" : "Has Expiry"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={studentCanUpload} onCheckedChange={setStudentCanUpload} />
                  <span>{ar ? "يسمح للطالب بالرفع" : "Student Can Upload"}</span>
                </label>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingDocType || !docNameEn.trim()}
                  className="gap-1.5 h-8 text-xs"
                >
                  {savingDocType ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{ar ? "إضافة" : t("add")}</span>
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {ownedDocTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  {ar
                    ? "لا توجد أنواع مستندات إضافية بعد. المستندات الأساسية (الجواز، الإقامة، البطاقة الجامعية) مفعّلة دائمًا."
                    : "No extra document types yet. Core types (Passport, Iqomah/Visa, University Card) are always enabled."}
                </p>
              ) : (
                ownedDocTypes.map((dt) => (
                  <div
                    key={dt.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {ar ? dt.nameEn : dt.nameAr || dt.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={dt.active}
                        onCheckedChange={(checked) => toggleOwnedDocType(dt.id, checked)}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => deleteOwnedDocType(dt.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          {/* ── Tab 2: Request Types ── */}
          <TabsContent value="requests" className="space-y-4">
            <form
              onSubmit={handleAddRequestType}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-800">
                {ar ? "إضافة نوع طلب جديد" : "Add New Request Type"}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">
                    {ar ? "الاسم بالإنجليزية" : "English Name"}{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    required
                    value={reqNameEn}
                    onChange={(e) => setReqNameEn(e.target.value)}
                    placeholder="e.g. Room Transfer Letter"
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{ar ? "الاسم بالعربية" : "Arabic Name"}</Label>
                  <Input
                    value={reqNameAr}
                    onChange={(e) => setReqNameAr(e.target.value)}
                    placeholder="مثال: خطاب نقل غرفة"
                    className="h-9 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={iqomahOnly} onCheckedChange={setIqomahOnly} />
                  <span>{ar ? "لحاملي الإقامة فقط" : "Iqomah Holders Only"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={requiresAttachment} onCheckedChange={setRequiresAttachment} />
                  <span>{ar ? "يتطلب مرفقًا" : "Requires Attachment"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch checked={requiresResultFile} onCheckedChange={setRequiresResultFile} />
                  <span>{ar ? "يتطلب ملف نتيجة PDF" : "Requires Result PDF"}</span>
                </label>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingReqType || !reqNameEn.trim()}
                  className="gap-1.5 h-8 text-xs"
                >
                  {savingReqType ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{ar ? "إضافة" : t("add")}</span>
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {requestTypes.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  {ar
                    ? "أنواع الطلبات الأساسية (تجديد الإقامة، تأشيرة خروج وعودة، تذكرة سفر، خطاب قيد، تحديث الجواز) جاهزة وستظهر هنا بعد ربط قاعدة البيانات."
                    : "Built-in request types (Iqomah Renewal, Exit/Re-Entry Visa, Return Ticket, Letter of Enrollment, Passport Update) will appear here once connected to the API."}
                </p>
              ) : (
                requestTypes.map((rt) => (
                  <div
                    key={rt.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {ar ? rt.nameAr || rt.nameEn : rt.nameEn}
                        </span>
                        {rt.isSystem && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            {ar ? "أساسي" : "System"}
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {ar ? rt.nameEn : rt.nameAr || rt.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        {rt.isOpen ? (ar ? "مفتوح" : "Open") : ar ? "مغلق" : "Closed"}
                      </span>
                      <Switch
                        checked={rt.isOpen}
                        onCheckedChange={(checked) => toggleRequestTypeOpen(rt.id, checked)}
                      />
                      {!rt.isSystem && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => deleteRequestType(rt.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
