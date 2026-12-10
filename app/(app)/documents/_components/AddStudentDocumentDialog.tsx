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
      toast.error(t("doc_enter_document_name"));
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
      <DialogContent size="md" data-testid="add-student-document-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 type-section-title font-bold">
            <FilePlus2 className="h-4 w-4 text-primary" />
            <span>{t("doc_add_document_title")}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">{t("doc_add_document_desc")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label className="text-xs">{t("doc_document_type")}</Label>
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
                <SelectItem value={CUSTOM_TYPE_VALUE}>{t("doc_custom_doc_option")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isCustom && (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {t("doc_document_name")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t("doc_document_name_placeholder")}
                data-testid="custom-doc-name-input"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {(isCustom || chosenType?.hasNumber) && (
              <div className="sm:col-span-2 space-y-1.5">
                <Label className="text-xs">{t("doc_document_number_optional")}</Label>
                <Input
                  dir="ltr"
                  className="text-start tabular-nums"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  data-testid="custom-doc-number-input"
                />
              </div>
            )}

            {(isCustom || chosenType?.hasIssueDate) && (
              <div className="space-y-1.5">
                <Label className="text-xs">{t("doc_issue_date")}</Label>
                <Input
                  dir="ltr"
                  type="date"
                  className="text-start tabular-nums"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  data-testid="custom-doc-issued-input"
                />
              </div>
            )}

            {(isCustom || chosenType?.hasExpiryDate) && (
              <div className="space-y-1.5">
                <Label className="text-xs">{t("doc_expiry_date")}</Label>
                <Input
                  dir="ltr"
                  type="date"
                  className="text-start tabular-nums"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  data-testid="custom-doc-expiry-input"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("doc_document_file")}</Label>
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
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={saving || (isCustom && !customName.trim())}
              data-testid="custom-doc-submit"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t("save")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
