"use client";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogSheetGrabber,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarClock, FileText, Loader2, Printer, X } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { extractDynamicFileIds, toCatalogServiceCode } from "@/lib/documents/service-registry";
import { STATUSES } from "../_lib/constants";
import { isStipendDisbursementRequest } from "../_lib/requestHelpers";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { AttachmentPill } from "./AttachmentPill";
import { DocumentDynamicDetails } from "./DocumentDynamicDetails";
import { DocumentDossierFiles } from "./DocumentDossierFiles";

const STATUS_DOT: Record<string, string> = {
  pending: "bg-blue-600",
  in_progress: "bg-amber-500",
  approved: "bg-sky-600",
  completed: "bg-emerald-600",
  rejected: "bg-rose-600",
  cancelled: "bg-slate-400",
};

/**
 * Staff / Admin Split Review & Dossier Modal (v2.1).
 * Desktop (lg+): Left = Dynamic 19-service details, attachments & Passport/Iqomah previews;
 *                Right = Student identity card (snapshot-first) + Status triage + Result upload + Vault expiry sync + Print/Save.
 * Mobile (< lg): Unified Bottom Sheet with swipe grabber & 16px controls.
 */
export function DocumentReviewModal({ state }: { state: DocumentsPageState }) {
  const {
    edit,
    setEdit,
    t,
    lang,
    user,
    canProcessDocs,
    submitEdit,
    saving,
    getStudentForDoc,
    handlePrintDossier,
    openStipendQmsPrint,
    requiresResultFileForDoc,
  } = state;
  const currentUserId = user && typeof user === "object" ? user.id : null;
  const isAdmin = Boolean(user && typeof user === "object" && user.role === "admin");
  const isSelfRow = Boolean(edit && !isAdmin && currentUserId && edit.user_id === currentUserId);
  const canSaveStatus = canProcessDocs && !isSelfRow;

  const student = edit ? getStudentForDoc(edit) : null;
  const snap = edit?.studentSnapshot ?? null;
  const canonicalCode = edit
    ? toCatalogServiceCode(edit.documentType?.code || edit.request_type)
    : "";
  const isCompleted = Boolean(edit && (edit.status || "").toLowerCase() === "completed");
  const isSoftcopyLetter = Boolean(
    edit &&
      canonicalCode === "LETTER_OF_ENROLLMENT" &&
      String(edit.dynamic_data?.delivery_method ?? "").toLowerCase() === "softcopy",
  );
  const isResultRequired = Boolean(
    edit &&
      isCompleted &&
      (edit.documentType?.requiresResultFile === true ||
        isSoftcopyLetter ||
        requiresResultFileForDoc(edit)),
  );
  const showExpirySync = Boolean(
    isCompleted && (canonicalCode === "RESIDENCY" || canonicalCode === "VISITOR_ID_RENEWAL"),
  );

  const requestTitle = edit
    ? (lang === "ar"
        ? edit.documentType?.nameAr || edit.documentType?.nameEn
        : edit.documentType?.nameEn) || t(edit.request_type)
    : "";

  const studentDisplayName =
    (lang === "ar"
      ? snap?.nameAr || snap?.nameEn || student?.arabicName || student?.englishName
      : snap?.nameEn || snap?.nameAr || student?.englishName || student?.arabicName) ||
    student?.full_name ||
    edit?.user_name ||
    "—";
  const avatarInitial = studentDisplayName.trim().charAt(0).toUpperCase() || "S";
  const univId = snap?.universityId || student?.universityId || student?.university_id || "";
  const room = student?.roomNumber || student?.room_number || "";
  const nationality = snap?.nationality || student?.nationality || "";
  const programName =
    (lang === "ar"
      ? snap?.programNameAr || snap?.programName
      : snap?.programName || snap?.programNameAr) ||
    student?.programStudy ||
    student?.program_study ||
    "";
  const phone = snap?.phone || student?.phone || "";

  const submittedAttachmentIds = edit
    ? [
        ...new Set([
          ...(edit.attachment_file_ids || []),
          ...extractDynamicFileIds(
            edit.dynamic_data &&
              typeof edit.dynamic_data === "object" &&
              !Array.isArray(edit.dynamic_data)
              ? (edit.dynamic_data as Record<string, unknown>)
              : null,
          ),
        ]),
      ]
    : [];

  const formattedCreated = edit?.created_at
    ? new Date(edit.created_at).toLocaleString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  return (
    <Dialog open={!!edit} onOpenChange={(o) => !saving && !o && setEdit(null)}>
      <DialogContent
        size="2xl"
        hideCloseButton
        hideGrabber
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="gap-0 p-0 pb-0 sm:p-0 overflow-hidden max-h-[92dvh] sm:max-h-[90dvh] flex flex-col"
        data-testid="document-review-modal"
      >
        <DialogSheetGrabber />

        {edit && (
          <div className="flex flex-col lg:grid lg:grid-cols-[1fr_24rem] overflow-y-auto lg:overflow-hidden min-h-0 flex-1">
            {/* LEFT PANEL — Dynamic 19-Service Details, Attachments & Verified Vault Scans */}
            <div className="flex flex-col min-w-0 bg-white lg:overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="type-section-title font-bold text-slate-900">
                      {requestTitle}
                    </DialogTitle>
                    <StatusBadge status={edit.status} />
                  </div>
                  <DialogDescription className="type-meta text-slate-500">
                    {formattedCreated}
                  </DialogDescription>
                </div>

                {/* Mobile-only close button */}
                <button
                  type="button"
                  onClick={() => !saving && setEdit(null)}
                  aria-label={t("close")}
                  className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
                >
                  <X className="h-4 w-4 stroke-[2.2]" />
                </button>
              </div>

              {/* Dynamic 19-Service Details Renderer */}
              <DocumentDynamicDetails doc={edit} student={student} variant="modal" />

              {/* Student Notes */}
              {edit.notes && (
                <div className="rounded-2xl border border-border bg-slate-50/70 p-3.5 space-y-1">
                  <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                    {t("notes")}
                  </div>
                  <p className="type-body text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {edit.notes}
                  </p>
                </div>
              )}

              {/* Submitted Attachments */}
              {submittedAttachmentIds.length > 0 && (
                <div className="space-y-2">
                  <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                    {t("doc_submitted_attachments")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {submittedAttachmentIds.map((fid) => (
                      <AttachmentPill key={fid} fileId={fid} />
                    ))}
                  </div>
                </div>
              )}

              {/* Verified Vault Documents (Passport & Residency scan previews) */}
              <div className="space-y-2">
                <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                  {t("doc_verified_vault_docs")}
                </div>
                <DocumentDossierFiles state={state} r={edit} student={student} />
              </div>
            </div>

            {/* RIGHT PANEL — Student Identity + Status Triage + Print / Save */}
            <form
              onSubmit={submitEdit}
              className="flex flex-col border-t lg:border-t-0 lg:border-s border-border bg-[#FAFBFD] p-5 sm:p-6 lg:overflow-y-auto"
            >
              {/* Right Panel Header (Desktop) */}
              <div className="hidden lg:flex items-center justify-between gap-2 pb-4">
                <h3 className="type-section-title font-bold text-slate-900">
                  {t("doc_review_title")}
                </h3>
                <button
                  type="button"
                  onClick={() => !saving && setEdit(null)}
                  aria-label={t("close")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                >
                  <X className="h-4 w-4 stroke-[2.2]" />
                </button>
              </div>

              <div className="space-y-4 flex-1">
                {/* Student Identity Card (Snapshot-first) */}
                <div className="rounded-2xl border border-border bg-white p-3.5 space-y-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 type-body font-bold text-primary">
                      {avatarInitial}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate type-body font-semibold text-slate-900">
                        {studentDisplayName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 type-meta text-slate-500 tabular-nums">
                        {univId && <span dir="ltr">{univId}</span>}
                        {room && (
                          <span>
                            · {t("room")} <span dir="ltr">{room}</span>
                          </span>
                        )}
                        {nationality && <span>· {nationality}</span>}
                      </div>
                    </div>
                  </div>
                  {(programName || phone) && (
                    <div className="border-t border-slate-100 pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 type-meta text-slate-500">
                      {programName && <span className="truncate">{programName}</span>}
                      {phone && (
                        <span dir="ltr" className="tabular-nums">
                          {phone}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Select (dot-coded) */}
                <div className="space-y-1.5">
                  <Label className="type-label font-semibold text-slate-700">{t("status")}</Label>
                  <Select
                    value={edit.status.toLowerCase()}
                    onValueChange={(v) => edit && setEdit({ ...edit, status: v })}
                  >
                    <SelectTrigger className="bg-white" data-testid="review-status-select">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            STATUS_DOT[edit.status.toLowerCase()] || "bg-slate-400"
                          }`}
                        />
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                STATUS_DOT[s] || "bg-slate-400"
                              }`}
                            />
                            <span>{t(s)}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Result File Upload — always rendered when status === "completed" (required or optional) */}
                {isCompleted && (
                  <div
                    className={`space-y-2 rounded-2xl border p-3.5 ${
                      isResultRequired
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-slate-200 bg-white"
                    }`}
                    data-testid="upload-result-file-section"
                  >
                    <Label className="flex flex-wrap items-center gap-1.5 type-label font-semibold text-slate-900">
                      <FileText
                        className={`h-4 w-4 shrink-0 ${
                          isResultRequired ? "text-emerald-700" : "text-primary"
                        }`}
                      />
                      <span>{t("doc_result_file_label")}</span>
                      {isResultRequired ? (
                        <span className="text-rose-500">*</span>
                      ) : (
                        <span className="type-meta font-normal text-slate-500">
                          ({t("optional")})
                        </span>
                      )}
                    </Label>
                    <FileUpload
                      kind="request_result"
                      accept=".pdf,application/pdf,image/*"
                      value={edit.result_file_id || null}
                      onChange={(id: string | null) =>
                        edit && setEdit({ ...edit, result_file_id: id })
                      }
                      label={t("doc_result_file_label")}
                    />
                    <p className="type-meta text-slate-500">{t("doc_max_pdf_hint")}</p>
                    {isResultRequired ? (
                      !edit.result_file_id && (
                        <p className="type-meta text-amber-700 font-medium">
                          {t("doc_result_file_required")}
                        </p>
                      )
                    ) : (
                      <p className="type-meta text-slate-500">
                        {t("doc_result_file_optional_hint")}
                      </p>
                    )}
                  </div>
                )}

                {/* Vault Expiry Auto-Sync for RESIDENCY & VISITOR_ID_RENEWAL on Completed */}
                {showExpirySync && (
                  <div
                    className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5"
                    data-testid="review-new-expiry-section"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor="review-new-expiry-date"
                        className="flex items-center gap-1.5 type-label font-semibold text-blue-950"
                      >
                        <CalendarClock className="h-4 w-4 shrink-0 text-primary" />
                        <span>{t("doc_new_expiry_date")}</span>
                      </Label>
                      {edit.new_expiry_date && (
                        <button
                          type="button"
                          onClick={() => setEdit({ ...edit, new_expiry_date: null })}
                          className="type-meta font-medium text-primary hover:underline"
                        >
                          {t("doc_clear_date")}
                        </button>
                      )}
                    </div>
                    <DatePicker
                      id="review-new-expiry-date"
                      value={edit.new_expiry_date || ""}
                      onChange={(d) => setEdit({ ...edit, new_expiry_date: d || null })}
                      placeholder={t("doc_new_expiry_date_placeholder")}
                      className="bg-white"
                    />
                    <p className="type-meta text-slate-600">{t("doc_new_expiry_date_hint")}</p>
                  </div>
                )}

                {/* Admin Note */}
                <div className="space-y-1.5">
                  <Label className="type-label font-semibold text-slate-700">
                    {t("admin_note")}
                  </Label>
                  <Textarea
                    rows={4}
                    value={edit.admin_note || ""}
                    onChange={(e) => setEdit({ ...edit, admin_note: e.target.value })}
                    className="bg-white resize-none"
                    data-testid="review-admin-note"
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-5 border-t border-slate-200/80 pt-4 space-y-2">
                {isStipendDisbursementRequest(edit) && (
                  <Button
                    type="button"
                    variant="pillSecondary"
                    onClick={() => openStipendQmsPrint(edit)}
                    disabled={saving}
                    className="w-full gap-1.5 border-emerald-300 bg-emerald-50 font-semibold text-emerald-900 hover:bg-emerald-100"
                    data-testid="review-print-stipend-qms-btn"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{t("qms_print_btn")}</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => handlePrintDossier(edit)}
                  disabled={saving}
                  className="w-full gap-1.5"
                  data-testid="review-print-dossier-btn"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>
                    {isStipendDisbursementRequest(edit)
                      ? t("doc_action_print_standard_dossier")
                      : t("doc_action_print_dossier")}
                  </span>
                </Button>

                <Button
                  type="submit"
                  variant="pillPrimary"
                  className="w-full gap-1.5"
                  disabled={saving || !canSaveStatus || (isResultRequired && !edit.result_file_id)}
                  title={isSelfRow ? t("self_action_forbidden") : undefined}
                  data-testid="doc-update-submit"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("doc_save_status_update")}</span>
                </Button>
              </div>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
