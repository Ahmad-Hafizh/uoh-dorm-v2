"use client";

import { CreditCard } from "lucide-react";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";
import { DocumentPreviewCard } from "./DocumentPreviewCard";

export function DocumentDossierFiles({
  state,
  r,
  student,
}: {
  state: DocumentsPageState;
  r: DocumentRequest;
  student: StudentProfile | null;
}) {
  const { t } = state;
  const isStudentVisa = (student?.residency_type || student?.residencyType) === "STUDENT_VISA";
  const hasNewPassportFile =
    r.request_type === "update_passport" && Boolean(r.dynamic_data?.passport_file);
  const passportNo =
    r.request_type === "update_passport" && r.dynamic_data?.new_passport_number
      ? r.dynamic_data.new_passport_number
      : student?.passport_number || student?.passportNumber || "—";
  const residencyNo = student?.residency_number || student?.residencyNumber || "—";

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
        <CreditCard className="h-4 w-4 text-primary" />
        <span>{t("student_dossier")}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Passport Preview Card */}
        <DocumentPreviewCard
          fileId={
            hasNewPassportFile ? r.dynamic_data!.passport_file! : student?.passport_file_id || null
          }
          title={hasNewPassportFile ? t("doc_new_passport_scan") : t("passport_scan")}
          subtitle={`${t("doc_no_prefix")} ${passportNo}`}
          subtitleLtrValue={passportNo}
        />

        {/* 2. Residency Document Preview Card */}
        <DocumentPreviewCard
          fileId={student?.residency_file_id || student?.iqomah_file_id || null}
          title={isStudentVisa ? t("doc_student_visa_scan") : t("residency_scan")}
          subtitle={`${t("doc_no_prefix")} ${residencyNo}`}
          subtitleLtrValue={residencyNo}
        />
      </div>
    </div>
  );
}
