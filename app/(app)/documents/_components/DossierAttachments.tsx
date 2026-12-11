"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { api } from "@/lib/api";
import { fileDownloadUrl, type FileMeta } from "@/components/shared/FileUpload";
import { extractDynamicFileIds, toCatalogServiceCode } from "@/lib/documents/service-registry";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

function DossierFileVisual({
  fileId,
  alt,
  emptyLabel,
  t,
}: {
  fileId: string | null;
  alt: string;
  emptyLabel: string;
  t: (k: string) => string;
}) {
  const [metaState, setMetaState] = useState<{ fileId: string; meta: FileMeta } | null>(null);
  const [errorForId, setErrorForId] = useState<string | null>(null);

  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    api
      .get<FileMeta>(`/files/${encodeURIComponent(fileId)}`)
      .then((res) => {
        if (!cancelled) setMetaState({ fileId, meta: res.data });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  if (!fileId) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded">
        {emptyLabel}
      </div>
    );
  }

  const meta = metaState?.fileId === fileId ? metaState.meta : null;
  const imgError = errorForId === fileId;
  const isPdf =
    meta?.content_type === "application/pdf" ||
    meta?.original_filename?.toLowerCase().endsWith(".pdf");

  if (isPdf || imgError) {
    return (
      <div className="min-h-28 flex flex-col items-center justify-center gap-1.5 rounded border border-slate-300 bg-slate-50/80 px-3 py-4 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
          <FileText className="h-3.5 w-3.5 text-slate-700" />
          <span>{t("dossier_pdf_file_label")}</span>
        </div>
        {meta?.original_filename && (
          <div dir="ltr" className="text-xs font-mono font-semibold text-slate-900 break-all">
            {meta.original_filename}
          </div>
        )}
        {meta?.size ? (
          <div dir="ltr" className="text-[10px] text-slate-500 tabular-nums">
            {Math.max(1, Math.round(meta.size / 1024))} KB
          </div>
        ) : null}
        <div className="text-[10px] text-slate-500">{t("dossier_pdf_attached_notice")}</div>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fileDownloadUrl(fileId)}
      alt={alt}
      onError={() => setErrorForId(fileId)}
      className="max-h-48 max-w-full mx-auto object-contain rounded border border-slate-200"
    />
  );
}

interface LabeledAttachment {
  fileId: string;
  label: string;
}

function collectAdditionalAttachments(
  doc: DocumentRequest,
  shownIds: Set<string>,
  t: (k: string) => string,
): LabeledAttachment[] {
  const result: LabeledAttachment[] = [];
  const seen = new Set<string>(shownIds);

  const dyn =
    doc.dynamic_data && typeof doc.dynamic_data === "object" && !Array.isArray(doc.dynamic_data)
      ? (doc.dynamic_data as Record<string, unknown>)
      : null;

  const pushLabeled = (raw: unknown, label: string) => {
    if (typeof raw !== "string" || !raw.trim()) return;
    const id = raw.trim();
    if (seen.has(id)) return;
    seen.add(id);
    result.push({ fileId: id, label });
  };

  if (dyn) {
    pushLabeled(dyn.ticket_file_id, t("doc_ticket_invoice_file"));
    pushLabeled(dyn.graduation_certificate_file_id, t("doc_graduation_cert_file"));
    pushLabeled(dyn.iban_file_id, t("doc_iban_letter_label"));
    pushLabeled(dyn.international_license_file_id, t("doc_international_license_file"));
    pushLabeled(dyn.passport_file_id || dyn.passport_file, t("doc_new_passport_scan"));

    if (Array.isArray(dyn.educational_visa_file_ids)) {
      const total = dyn.educational_visa_file_ids.length;
      dyn.educational_visa_file_ids.forEach((fid, idx) => {
        pushLabeled(
          fid,
          total > 1
            ? `${t("doc_educational_visa_files")} #${idx + 1}`
            : t("doc_educational_visa_files"),
        );
      });
    }

    // Any remaining *_file_id / *_file_ids from dynamic_data not matched above
    for (const fid of extractDynamicFileIds(dyn)) {
      if (!seen.has(fid)) {
        pushLabeled(fid, t("dossier_additional_attachment"));
      }
    }
  }

  // Remaining attachment_file_ids not yet included
  let extraCounter = 1;
  for (const fid of doc.attachment_file_ids || []) {
    if (!seen.has(fid)) {
      pushLabeled(
        fid,
        `${t("dossier_additional_attachment")} #${extraCounter}`,
      );
      extraCounter += 1;
    }
  }

  return result;
}

export function DossierAttachments({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { t } = state;
  const { doc, student } = printableDoc;
  const snap = doc.studentSnapshot ?? null;
  const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);

  const rawResidencyType =
    snap?.residencyType ?? student?.residency_type ?? student?.residencyType ?? "";
  const isStudentVisa =
    rawResidencyType === "VISITOR" || rawResidencyType === "STUDENT_VISA";

  const newPassportFileId =
    canonical === "PASSPORT"
      ? doc.dynamic_data?.passport_file_id || doc.dynamic_data?.passport_file || null
      : null;
  const hasNewPassportFile = Boolean(newPassportFileId);

  const passportFileId = hasNewPassportFile
    ? newPassportFileId
    : snap?.passportFileId || student?.passport_file_id || null;

  const residencyFileId =
    snap?.residencyFileId || student?.residency_file_id || student?.iqomah_file_id || null;

  const shownPrimaryIds = new Set<string>();
  if (passportFileId) shownPrimaryIds.add(passportFileId);
  if (residencyFileId) shownPrimaryIds.add(residencyFileId);

  const additionalAttachments = collectAdditionalAttachments(doc, shownPrimaryIds, t);

  return (
    <div className="mb-8 space-y-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-1.5 border border-slate-300">
        {t("dossier_section_attachments_v2")}
      </h3>

      {/* Side-by-side Passport & Residency / Visitor ID Scans */}
      <div className="grid grid-cols-2 gap-4 print-avoid-break">
        <div className="print-avoid-break border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {hasNewPassportFile ? t("doc_new_passport_scan") : t("passport_scan")}
          </div>
          <DossierFileVisual
            fileId={passportFileId}
            alt={hasNewPassportFile ? t("doc_new_passport_scan") : t("passport_scan")}
            emptyLabel={t("dossier_no_passport_attached")}
            t={t}
          />
        </div>

        <div className="print-avoid-break border border-slate-300 p-3 rounded text-center">
          <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
            {isStudentVisa ? t("doc_student_visa_scan") : t("residency_scan")}
          </div>
          <DossierFileVisual
            fileId={residencyFileId}
            alt={isStudentVisa ? t("doc_student_visa_scan") : t("residency_scan")}
            emptyLabel={t("dossier_no_residency_attached")}
            t={t}
          />
        </div>
      </div>

      {/* Additional Request Attachments (Ticket Invoice, Bank IBAN Letter, Grad Cert, Ed Visa, Int'l License, etc.) */}
      {additionalAttachments.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            {t("dossier_additional_attachments")}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {additionalAttachments.map((item) => (
              <div
                key={item.fileId}
                className="print-avoid-break border border-slate-300 p-3 rounded text-center"
              >
                <div className="text-[11px] font-bold text-slate-800 mb-2 pb-1 border-b border-slate-200">
                  {item.label}
                </div>
                <DossierFileVisual
                  fileId={item.fileId}
                  alt={item.label}
                  emptyLabel={t("no_data")}
                  t={t}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
