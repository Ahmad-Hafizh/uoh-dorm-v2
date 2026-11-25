"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
import FileUpload from "@/components/shared/FileUpload";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

const CUSTOM_TYPE_VALUE = "__custom__";

export function AddStudentDocumentDialog({
  open,
  onOpenChange,
  state,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: DocumentsPageState;
}) {
  const { lang, t, documentTypes, addCustomDocument } = state;
  const ar = lang === "ar";
  const activeTypes = documentTypes.filter(
    (dt) =>
      dt.active &&
      dt.canSelfUpload &&
      dt.code !== "PASSPORT" &&
      dt.code !== "RESIDENCY" &&
      dt.code !== "UNIVERSITY_CARD",
  );

  const [selectedType, setSelectedType] = useState<string>(CUSTOM_TYPE_VALUE);
  const [customName, setCustomName] = useState("");
  const [number, setNumber] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [fileId, setFileId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const chosenType = activeTypes.find((dt) => dt.id === selectedType) ?? null;
  const isCustom = selectedType === CUSTOM_TYPE_VALUE;

  const resetForm = () => {
    setSelectedType(CUSTOM_TYPE_VALUE);
    setCustomName("");
    setNumber("");
    setIssuedAt("");
    setExpiresAt("");
    setFileId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCustom && !customName.trim()) {
      toast.error(ar ? "يرجى إدخال اسم المستند" : "Please enter a document name");
      return;
    }
    setSaving(true);
    try {
      const ok = await addCustomDocument({
        documentTypeId: isCustom ? null : selectedType,
        customName: isCustom ? customName.trim() : null,
        number: number.trim() || null,
        issuedAt: issuedAt || null,
        expiresAt: expiresAt || null,
        fileId,
      });
      if (ok) {
        resetForm();
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) {
          if (!next) resetForm();
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-w-lg rounded-2xl" data-testid="add-student-document-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FilePlus2 className="h-4 w-4 text-primary" />
            <span>{ar ? "إضافة مستند جديد" : "Add Document"}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label className="text-xs">{ar ? "نوع المستند" : "Document Type"}</Label>
            <Select value={selectedType} onValueChange={setSelectedType}>
              <SelectTrigger data-testid="custom-doc-type-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {activeTypes.map((dt) => (
                  <SelectItem key={dt.id} value={dt.id}>
                    {ar ? dt.nameAr || dt.nameEn : dt.nameEn}
                  </SelectItem>
                ))}
                <SelectItem value={CUSTOM_TYPE_VALUE}>
                  {ar ? "مستند مخصص (إدخال الاسم يدويًا)" : "Custom document (enter name)"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isCustom && (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {ar ? "اسم المستند" : "Document Name"}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={
                  ar
                    ? "مثال: التأمين الطبي، خطاب المنحة، شهادة الثانوية..."
                    : "e.g. Medical Insurance, Scholarship Letter..."
                }
                data-testid="custom-doc-name-input"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {(isCustom || chosenType?.hasNumber) && (
              <div className="sm:col-span-2 space-y-1.5">
                <Label className="text-xs">
                  {ar ? "رقم المستند (اختياري)" : "Document Number (optional)"}
                </Label>
                <Input
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  data-testid="custom-doc-number-input"
                />
              </div>
            )}

            {(isCustom || chosenType?.hasIssueDate) && (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {ar ? "تاريخ الإصدار" : "Issue Date"}
                </Label>
                <Input
                  type="date"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  data-testid="custom-doc-issued-input"
                />
              </div>
            )}

            {(isCustom || chosenType?.hasExpiryDate) && (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {ar ? "تاريخ الانتهاء" : "Expiry Date"}
                </Label>
                <Input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  data-testid="custom-doc-expiry-input"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{ar ? "ملف المستند" : "Document File"}</Label>
            <FileUpload
              kind="document"
              value={fileId}
              onChange={setFileId}
              label={t("upload")}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={saving || (isCustom && !customName.trim())}
              data-testid="custom-doc-submit"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
