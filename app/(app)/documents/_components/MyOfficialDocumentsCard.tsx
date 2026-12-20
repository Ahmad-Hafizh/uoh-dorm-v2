"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { BookOpen, CreditCard, FileText, IdCard, Lock, Trash2 } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import FilePreview from "@/components/shared/FilePreview";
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

function daysUntilDate(val?: string | null): number | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function isDocExpired(val?: string | null) {
  const days = daysUntilDate(val);
  return days !== null && days < 0;
}

function VaultStatusPill({
  hasFile,
  expiry,
  t,
}: {
  hasFile: boolean;
  expiry?: string | null;
  t: (key: string) => string;
}) {
  if (!hasFile) {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 type-badge font-semibold text-rose-700">
        {t("doc_vault_missing_scan")}
      </span>
    );
  }
  const days = daysUntilDate(expiry);
  if (days !== null && days < 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 type-badge font-semibold text-rose-700">
        {t("expired")}
      </span>
    );
  }
  if (days !== null && days <= 30) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 type-badge font-semibold text-amber-700">
        {t("doc_vault_expiring_soon")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 type-badge font-semibold text-emerald-700">
      {t("doc_vault_valid")}
    </span>
  );
}

/**
 * Student's personal document vault (v2.1):
 * Clean 2-column Bento cards for core official documents (Passport, Iqomah/Visa, University Card)
 * plus extra/custom documents with status chips and thumb-friendly file controls.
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
    addStudentDocOpen,
    setAddStudentDocOpen,
  } = state;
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
  const rawResidencyType =
    studentProfile.residencyType || studentProfile.residency_type || "NONE";
  const isVisa = rawResidencyType === "STUDENT_VISA" || rawResidencyType === "VISITOR";
  const isIqomah = rawResidencyType === "IQOMAH" && residencyNumber !== "—";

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
      {!policy.allowDocumentsUpload && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 type-badge font-semibold text-amber-800">
          <Lock className="h-3.5 w-3.5" />
          <span>{t("doc_upload_locked_admin")}</span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Passport Card */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
                <BookOpen className="h-4 w-4" />
              </span>
              <span className="truncate type-section-title font-bold text-slate-900">
                {t("passport")}
              </span>
            </div>
            <VaultStatusPill hasFile={Boolean(passportFile)} expiry={passportExpiry} t={t} />
          </div>

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">{t("passport_number")}</Label>
              <div
                dir="ltr"
                className="type-body font-semibold text-slate-900 tabular-nums text-start"
              >
                {passportNumber}
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">{t("passport_expiry")}</Label>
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
                  className="type-body font-semibold text-slate-900 tabular-nums text-start"
                >
                  {passportExpiry || "—"}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <Label className="type-label text-slate-600">{t("passport_file")}</Label>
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

        {/* 2. Iqomah / Student Visa Card */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
                <CreditCard className="h-4 w-4" />
              </span>
              <span className="truncate type-section-title font-bold text-slate-900">
                {isVisa ? t("residency_student_visa") : t("doc_iqomah_residency_title")}
              </span>
            </div>
            <VaultStatusPill hasFile={Boolean(residencyFile)} expiry={residencyExpiry} t={t} />
          </div>

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">
                {isVisa
                  ? t("doc_visa_number")
                  : isIqomah
                    ? t("iqomah_number")
                    : t("doc_residency_number_label")}
              </Label>
              <div
                dir="ltr"
                className="type-body font-semibold text-slate-900 tabular-nums text-start"
              >
                {residencyNumber}
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">
                {isVisa
                  ? t("doc_visa_expiry")
                  : isIqomah
                    ? t("iqomah_expiry")
                    : t("doc_residency_expiry_label")}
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
                  className="type-body font-semibold text-slate-900 tabular-nums text-start"
                >
                  {residencyExpiry || "—"}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <Label className="type-label text-slate-600">
              {isVisa
                ? t("doc_student_visa_scan")
                : isIqomah
                  ? t("iqomah_file")
                  : t("doc_residency_scan_label")}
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
              label={isIqomah ? t("upload_iqomah_now") : t("doc_upload_residency_now")}
            />
          </div>
        </Card>

        {/* 3. University Card */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
                <IdCard className="h-4 w-4" />
              </span>
              <span className="truncate type-section-title font-bold text-slate-900">
                {t("doc_university_card")}
              </span>
            </div>
            <VaultStatusPill
              hasFile={Boolean(universityCardFile)}
              expiry={universityCardExpiry}
              t={t}
            />
          </div>

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">{t("doc_issue_date")}</Label>
              <div
                dir="ltr"
                className="type-body font-semibold text-slate-900 tabular-nums text-start"
              >
                {universityCardIssue || "—"}
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <Label className="type-meta text-slate-500">{t("doc_expiry_date")}</Label>
              <div
                dir="ltr"
                className="type-body font-semibold text-slate-900 tabular-nums text-start"
              >
                {universityCardExpiry || "—"}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <Label className="type-label text-slate-600">{t("doc_university_card_scan")}</Label>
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

        {/* 4. Extra & Custom Documents */}
        {customDocuments
          .filter((doc) => !(doc.documentType?.hideWhenExpired && isDocExpired(doc.expiresAt)))
          .map((doc) => {
            const isStaffIssued =
              doc.source === "REQUEST_FULFILLED" || doc.source === "STAFF_ENTRY";
            const title =
              (ar
                ? doc.documentType?.nameAr || doc.documentType?.nameEn
                : doc.documentType?.nameEn) ||
              doc.customName ||
              t("doc_generic_document");
            return (
              <Card
                key={doc.id}
                className="p-4 sm:p-5 space-y-4"
                data-testid={`custom-doc-${doc.id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-primary">
                      <FileText className="h-4 w-4" />
                    </span>
                    <span className="truncate type-section-title font-bold text-slate-900">
                      {title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <VaultStatusPill hasFile={Boolean(doc.fileId)} expiry={doc.expiresAt} t={t} />
                    {!isStaffIssued && (
                      <button
                        type="button"
                        onClick={() => setDocToDelete(doc)}
                        title={t("delete")}
                        aria-label={t("delete")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {(doc.number || doc.issuedAt || doc.expiresAt) && (
                  <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
                    {doc.number && (
                      <div className="min-w-0 space-y-1 sm:col-span-2">
                        <Label className="type-meta text-slate-500">{t("doc_number_label")}</Label>
                        <div
                          dir="ltr"
                          className="type-body font-semibold text-slate-900 tabular-nums text-start"
                        >
                          {doc.number}
                        </div>
                      </div>
                    )}
                    {doc.issuedAt && (
                      <div className="min-w-0 space-y-1">
                        <Label className="type-meta text-slate-500">{t("doc_issue_date")}</Label>
                        <div
                          dir="ltr"
                          className="type-body font-semibold text-slate-900 tabular-nums text-start"
                        >
                          {formatDateInput(doc.issuedAt)}
                        </div>
                      </div>
                    )}
                    {doc.expiresAt && (
                      <div className="min-w-0 space-y-1">
                        <Label className="type-meta text-slate-500">{t("doc_expiry_date")}</Label>
                        <div
                          dir="ltr"
                          className="type-body font-semibold text-slate-900 tabular-nums text-start"
                        >
                          {formatDateInput(doc.expiresAt)}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5 pt-0.5">
                  <Label className="type-label text-slate-600">{t("doc_attached_file")}</Label>
                  {isStaffIssued ? (
                    doc.fileId ? (
                      <FilePreview fileId={doc.fileId} />
                    ) : (
                      <p className="type-meta text-slate-400">—</p>
                    )
                  ) : (
                    <FileUpload
                      kind="document"
                      value={doc.fileId ?? null}
                      onChange={(fileId) => state.updateCustomDocumentFile(doc.id, fileId)}
                      label={t("upload")}
                    />
                  )}
                </div>
              </Card>
            );
          })}
      </div>

      <AddStudentDocumentDialog
        open={addStudentDocOpen}
        onOpenChange={setAddStudentDocOpen}
        state={state}
      />

      <ConfirmDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
        title={t("doc_delete_document_title")}
        description={t("doc_delete_document_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
