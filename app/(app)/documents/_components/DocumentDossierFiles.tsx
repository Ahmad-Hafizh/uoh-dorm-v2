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
  const { t, lang } = state;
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
            r.request_type === "update_passport" && r.dynamic_data?.passport_file
              ? r.dynamic_data.passport_file
              : student?.passport_file_id || null
          }
          title={
            r.request_type === "update_passport" && r.dynamic_data?.passport_file
              ? "صورة جواز السفر الجديد (New Passport)"
              : t("passport_scan")
          }
          subtitle={`No: ${
            r.request_type === "update_passport" && r.dynamic_data?.new_passport_number
              ? r.dynamic_data.new_passport_number
              : student?.passport_number || student?.passportNumber || "—"
          }`}
        />

        {/* 2. Residency Document Preview Card */}
        <DocumentPreviewCard
          fileId={student?.residency_file_id || student?.iqomah_file_id || null}
          title={
            (student?.residency_type || student?.residencyType) === "STUDENT_VISA"
              ? lang === "ar"
                ? "صورة تأشيرة الطالب"
                : "Student Visa Scan"
              : t("residency_scan")
          }
          subtitle={`No: ${student?.residency_number || student?.residencyNumber || "—"}`}
        />
      </div>
    </div>
  );
}
