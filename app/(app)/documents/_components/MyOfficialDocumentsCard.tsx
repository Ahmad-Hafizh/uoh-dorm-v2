"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Lock, CreditCard, BookOpen, IdCard, FileText, Plus, Trash2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { DEFAULT_PROFILE_EDIT_POLICY, type ProfileEditPolicy } from "@/lib/profile-edit-policy";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { StudentVaultDoc } from "../_lib/types";
import { AddStudentDocumentDialog } from "./AddStudentDocumentDialog";

function formatDateInput(val?: string | null) {
  if (!val) return "";
  return String(val).slice(0, 10);
}

function isDocExpired(val?: string | null) {
  if (!val) return false;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

/**
 * Student's personal document vault:
 * - Core official documents (Passport, Iqomah/Student Visa, University Card)
 * - Dynamic extra/custom documents added by admins or the student themselves
 */
export function MyOfficialDocumentsCard({ state }: { state: DocumentsPageState }) {
  const {
    isStaff,
    studentProfile,
    lang,
    t,
    patchStudentDocument,
    customDocuments,
    deleteCustomDocument,
  } = state;
  const [addOpen, setAddOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState<StudentVaultDoc | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [policy, setPolicy] = useState<ProfileEditPolicy>(DEFAULT_PROFILE_EDIT_POLICY);

  useEffect(() => {
    if (isStaff) return;
    api
      .get<ProfileEditPolicy>("/settings/profile-permissions")
      .then((r) => {
        if (r.data) setPolicy(r.data);
      })
      .catch(() => {});
  }, [isStaff]);

  if (isStaff || !studentProfile) return null;

  const ar = lang === "ar";
  const passportNumber = studentProfile.passportNumber || studentProfile.passport_number || "—";
  const passportExpiry = formatDateInput(
    studentProfile.passportExpiry || studentProfile.passport_expiry,
  );
  const residencyNumber =
    studentProfile.residencyNumber || studentProfile.residency_number || "—";
  const residencyExpiry = formatDateInput(
    studentProfile.residencyExpiry || studentProfile.residency_expiry,
  );
  const residencyType =
    studentProfile.residencyType || studentProfile.residency_type || "IQOMAH";
  const isVisa = residencyType === "STUDENT_VISA";

  const universityCardIssue = formatDateInput(
    studentProfile.universityCardIssueDate || studentProfile.university_card_issue_date,
  );
  const universityCardExpiry = formatDateInput(
    studentProfile.universityCardExpiry || studentProfile.university_card_expiry,
  );

  const passportFile = studentProfile.passport_file_id || null;
  const residencyFile = studentProfile.residency_file_id || studentProfile.iqomah_file_id || null;
  const universityCardFile =
    studentProfile.universityCardUrl || studentProfile.university_card_url || null;

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setDeleting(true);
    try {
      await deleteCustomDocument(docToDelete.id);
      setDocToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 print:hidden" data-testid="my-documents-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {t("doc_official_personal_heading")}
          </h2>
          {!policy.allowDocumentsUpload && (
            <Badge
              variant="outline"
              className="rounded-full text-[11px] text-amber-700 bg-amber-50 border-amber-200 gap-1"
            >
              <Lock className="h-3 w-3" />
              <span>{t("doc_upload_locked_admin")}</span>
            </Badge>
          )}
        </div>

        {policy.allowDocumentsUpload && (
          <Button
            variant="pillSecondary"
            onClick={() => setAddOpen(true)}
            className="w-full sm:w-auto gap-1.5"
            data-testid="add-student-doc-btn"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("doc_add_document")}</span>
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* ── 1. Passport Card ── */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BookOpen className="h-4 w-4 text-primary" />
            <span>{t("passport")}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t("passport_number")}</Label>
              <div dir="ltr" className="text-sm font-medium text-slate-900 tabular-nums text-start">
                {passportNumber}
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t("passport_expiry")}</Label>
              {policy.allowPassportInfo ? (
                <Input
                  dir="ltr"
                  type="date"
                  value={passportExpiry}
                  onChange={(e) => patchStudentDocument("passport_expiry", e.target.value || null)}
                  className="bg-white text-start tabular-nums"
                  data-testid="my-passport-expiry"
                />
              ) : (
                <div
                  dir="ltr"
                  className="text-sm font-medium text-slate-900 tabular-nums text-start"
                >
                  {passportExpiry || "—"}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <Label className="text-xs">{t("passport_file")}</Label>
            <FileUpload
              kind="passport"
              value={passportFile}
              onChange={(id: string | null) => {
                if (policy.allowDocumentsUpload) {
                  patchStudentDocument("passport_file_id", id);
                } else {
                  toast.error(t("doc_upload_locked_admin"));
                }
              }}
              label={t("upload_passport_now")}
            />
          </div>
        </Card>

        {/* ── 2. Iqomah / Student Visa Card ── */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CreditCard className="h-4 w-4 text-primary" />
            <span>
              {isVisa ? t("residency_student_visa") : t("doc_iqomah_residency_title")}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                {isVisa ? t("doc_visa_number") : t("iqomah_number")}
              </Label>
              <div dir="ltr" className="text-sm font-medium text-slate-900 tabular-nums text-start">
                {residencyNumber}
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                {isVisa ? t("doc_visa_expiry") : t("iqomah_expiry")}
              </Label>
              {policy.allowIqamahInfo ? (
                <Input
                  dir="ltr"
                  type="date"
                  value={residencyExpiry}
                  onChange={(e) =>
                    patchStudentDocument("residency_expiry", e.target.value || null)
                  }
                  className="bg-white text-start tabular-nums"
                  data-testid="my-residency-expiry"
                />
              ) : (
                <div
                  dir="ltr"
                  className="text-sm font-medium text-slate-900 tabular-nums text-start"
                >
                  {residencyExpiry || "—"}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <Label className="text-xs">
              {isVisa ? t("doc_student_visa_scan") : t("iqomah_file")}
            </Label>
            <FileUpload
              kind="iqomah"
              value={residencyFile}
              onChange={(id: string | null) => {
                if (policy.allowDocumentsUpload) {
                  patchStudentDocument("residency_file_id", id);
                } else {
                  toast.error(t("doc_upload_locked_admin"));
                }
              }}
              label={t("upload_iqomah_now")}
            />
          </div>
        </Card>

        {/* ── 3. University Card ── */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <IdCard className="h-4 w-4 text-primary" />
            <span>{t("doc_university_card")}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t("doc_issue_date")}</Label>
              <div dir="ltr" className="text-sm font-medium text-slate-900 tabular-nums text-start">
                {universityCardIssue || "—"}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t("doc_expiry_date")}</Label>
              <div dir="ltr" className="text-sm font-medium text-slate-900 tabular-nums text-start">
                {universityCardExpiry || "—"}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <Label className="text-xs">{t("doc_university_card_scan")}</Label>
            <FileUpload
              kind="document"
              value={universityCardFile}
              onChange={(id: string | null) => {
                if (policy.allowDocumentsUpload) {
                  patchStudentDocument("university_card_url", id);
                } else {
                  toast.error(t("doc_upload_locked_admin"));
                }
              }}
              label={t("upload")}
            />
          </div>
        </Card>

        {/* ── 4. Extra & Custom Documents (auto-hides expired docs when hideWhenExpired = true) ── */}
        {customDocuments
          .filter((doc) => !(doc.documentType?.hideWhenExpired && isDocExpired(doc.expiresAt)))
          .map((doc) => {
            const title =
              (ar
                ? doc.documentType?.nameAr || doc.documentType?.nameEn
                : doc.documentType?.nameEn) ||
              doc.customName ||
              t("doc_generic_document");
            return (
              <Card
                key={doc.id}
                className="p-4 sm:p-5 space-y-3.5"
                data-testid={`custom-doc-${doc.id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="truncate">{title}</span>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                    onClick={() => setDocToDelete(doc)}
                    title={t("delete")}
                    aria-label={t("delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {(doc.number || doc.issuedAt || doc.expiresAt) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {doc.number && (
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs text-muted-foreground">
                          {t("doc_number_label")}
                        </Label>
                        <div
                          dir="ltr"
                          className="text-sm font-medium text-slate-900 tabular-nums text-start"
                        >
                          {doc.number}
                        </div>
                      </div>
                    )}
                    {doc.issuedAt && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          {t("doc_issue_date")}
                        </Label>
                        <div
                          dir="ltr"
                          className="text-sm font-medium text-slate-900 tabular-nums text-start"
                        >
                          {formatDateInput(doc.issuedAt)}
                        </div>
                      </div>
                    )}
                    {doc.expiresAt && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          {t("doc_expiry_date")}
                        </Label>
                        <div
                          dir="ltr"
                          className="text-sm font-medium text-slate-900 tabular-nums text-start"
                        >
                          {formatDateInput(doc.expiresAt)}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs">{t("doc_attached_file")}</Label>
                  <FileUpload
                    kind="document"
                    value={doc.fileId ?? null}
                    onChange={(fileId) => state.updateCustomDocumentFile(doc.id, fileId)}
                    label={t("upload")}
                  />
                </div>
              </Card>
            );
          })}
      </div>

      <AddStudentDocumentDialog open={addOpen} onOpenChange={setAddOpen} state={state} />

      <ConfirmDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
        title={t("doc_delete_document_title")}
        description={t("doc_delete_document_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
