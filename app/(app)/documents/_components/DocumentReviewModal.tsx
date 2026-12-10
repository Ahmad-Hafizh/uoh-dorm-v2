"use client";

import { Button } from "@/components/ui/button";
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
import { FileText, Loader2, Printer, X } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { STATUSES } from "../_lib/constants";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { AttachmentPill } from "./AttachmentPill";
import { DocumentPassportUpdateDetails } from "./DocumentPassportUpdateDetails";
import { DocumentTicketDetails } from "./DocumentTicketDetails";
import { DocumentVisaDetails } from "./DocumentVisaDetails";
import { DocumentLetterDetails } from "./DocumentLetterDetails";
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
 * Desktop (lg+): Left = Request details, attachments & Passport/Iqomah previews;
 *                Right = Student identity card + Status triage + Result PDF + Admin Note + Print/Save.
 * Mobile (< lg): Unified Bottom Sheet with swipe grabber & 16px controls.
 */
export function DocumentReviewModal({ state }: { state: DocumentsPageState }) {
  const {
    edit,
    setEdit,
    t,
    lang,
    submitEdit,
    saving,
    getStudentForDoc,
    handlePrintDossier,
    requiresResultFileForDoc,
  } = state;

  const student = edit ? getStudentForDoc(edit) : null;
  const hasDynamicData = edit?.dynamic_data?.destination || false;
  const needsResultPdf = Boolean(
    edit && (edit.status || "").toLowerCase() === "completed" && requiresResultFileForDoc(edit),
  );

  const studentDisplayName =
    (lang === "ar"
      ? student?.arabicName || student?.englishName
      : student?.englishName || student?.arabicName) ||
    student?.full_name ||
    edit?.user_name ||
    "—";
  const avatarInitial = studentDisplayName.trim().charAt(0).toUpperCase() || "S";
  const univId = student?.universityId || student?.university_id || "";
  const room = student?.roomNumber || student?.room_number || "";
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
          <div className="flex flex-col lg:grid lg:grid-cols-[1fr_23.5rem] overflow-y-auto lg:overflow-hidden min-h-0 flex-1">
            {/* LEFT PANEL — Request Details, Attachments & Verified Vault Scans */}
            <div className="flex flex-col min-w-0 bg-white lg:overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="type-section-title font-bold text-slate-900">
                      {t(edit.request_type)}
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
                  className="lg:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
                >
                  <X className="h-4 w-4 stroke-[2.2]" />
                </button>
              </div>

              {/* Dynamic Request Type Details */}
              <DocumentPassportUpdateDetails state={state} r={edit} />
              <DocumentTicketDetails state={state} hasDynamicData={hasDynamicData} r={edit} />
              <DocumentVisaDetails state={state} r={edit} student={student} />
              <DocumentLetterDetails state={state} r={edit} />

              {/* Student Notes */}
              {edit.notes && (
                <div className="rounded-2xl border border-border bg-slate-50/70 p-3.5 space-y-1">
                  <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                    {t("notes")}
                  </div>
                  <p className="type-body text-slate-700 leading-relaxed">{edit.notes}</p>
                </div>
              )}

              {/* Submitted Attachments */}
              {edit.attachment_file_ids && edit.attachment_file_ids.length > 0 && (
                <div className="space-y-2">
                  <div className="type-meta font-semibold uppercase tracking-wide text-slate-400">
                    {t("doc_submitted_attachments")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {edit.attachment_file_ids.map((fid) => (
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
                {/* Student Identity Card */}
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
                        {student?.nationality && <span>· {student.nationality}</span>}
                      </div>
                    </div>
                  </div>
                  {(student?.programStudy || student?.program_study || student?.phone) && (
                    <div className="border-t border-slate-100 pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 type-meta text-slate-500">
                      {(student?.programStudy || student?.program_study) && (
                        <span className="truncate">
                          {student.programStudy || student.program_study}
                        </span>
                      )}
                      {student?.phone && (
                        <span dir="ltr" className="tabular-nums">
                          {student.phone}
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

                {/* Conditional Result PDF Upload (when Completed on types requiring result PDF) */}
                {needsResultPdf && (
                  <div
                    className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5"
                    data-testid="upload-result-file-section"
                  >
                    <Label className="flex items-center gap-1.5 type-label font-semibold text-emerald-950">
                      <FileText className="h-4 w-4 text-emerald-700" />
                      <span>{t("upload_result_file")}</span>
                      <span className="text-rose-500">*</span>
                    </Label>
                    <FileUpload
                      kind="request_result"
                      accept=".pdf,application/pdf"
                      value={edit.result_file_id || null}
                      onChange={(id: string | null) =>
                        edit && setEdit({ ...edit, result_file_id: id })
                      }
                      label={t("upload_result_file")}
                    />
                    {!edit.result_file_id && (
                      <p className="type-meta text-amber-700 font-medium">
                        {t("doc_result_file_required")}
                      </p>
                    )}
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
                <Button
                  type="button"
                  variant="pillSecondary"
                  onClick={() => handlePrintDossier(edit)}
                  disabled={saving}
                  className="w-full gap-1.5"
                  data-testid="review-print-dossier-btn"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t("doc_action_print_dossier")}</span>
                </Button>

                <Button
                  type="submit"
                  variant="pillPrimary"
                  className="w-full gap-1.5"
                  disabled={saving || (needsResultPdf && !edit.result_file_id)}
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
