"use client";

import { toCatalogServiceCode } from "@/lib/documents/service-registry";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierStudentTable({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { t, lang } = state;
  const { doc, student } = printableDoc;
  const snap = doc.studentSnapshot ?? null;
  const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);

  const studentName =
    (lang === "ar"
      ? snap?.nameAr || snap?.nameEn || student?.arabicName || student?.englishName
      : snap?.nameEn || snap?.nameAr || student?.englishName || student?.arabicName) ||
    student?.full_name ||
    doc.user_name;

  const universityId = snap?.universityId || student?.universityId || student?.university_id || "—";
  const nationality = snap?.nationality || student?.nationality || "—";
  const phone = snap?.phone || student?.phone || "";
  const program =
    (lang === "ar"
      ? snap?.programNameAr || snap?.programName
      : snap?.programName || snap?.programNameAr) ||
    student?.programStudy ||
    student?.program_study ||
    "";
  const room = student?.roomNumber || student?.room_number || "";

  const passportNo =
    canonical === "PASSPORT" && doc.dynamic_data?.new_passport_number
      ? doc.dynamic_data.new_passport_number
      : student?.passport_number || student?.passportNumber || "—";
  const passportExpiry = student?.passport_expiry || student?.passportExpiry || "";

  const rawResidencyType =
    snap?.residencyType ?? student?.residency_type ?? student?.residencyType ?? "IQOMAH";
  const residencyTypeLabel =
    rawResidencyType === "VISITOR" || rawResidencyType === "STUDENT_VISA"
      ? t("dossier_student_visa_label")
      : rawResidencyType === "NONE"
        ? "—"
        : t("residency_iqomah");

  const residencyNo =
    snap?.residencyNumber || student?.residency_number || student?.residencyNumber || "—";
  const residencyExpiry =
    snap?.residencyExpiresAt || student?.residency_expiry || student?.residencyExpiry || "";

  return (
    <tbody>
      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
          {t("full_name")}
        </td>
        <td className="p-2 w-1/4 border-e border-slate-300">{studentName}</td>
        <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
          {t("doc_dir_student_id")}
        </td>
        <td className="p-2 w-1/4">
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            {universityId}
          </span>
        </td>
      </tr>

      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("dossier_nationality")}
        </td>
        <td className="p-2 border-e border-slate-300">{nationality}</td>
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("passport_number")}
        </td>
        <td className="p-2">
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            {passportNo}
          </span>
          {passportExpiry && (
            <span className="text-[10px] text-slate-600 block">
              {t("dossier_exp_short")}:{" "}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {String(passportExpiry).slice(0, 10)}
              </span>
            </span>
          )}
        </td>
      </tr>

      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("residency_type_label")}
        </td>
        <td className="p-2 border-e border-slate-300 font-bold">{residencyTypeLabel}</td>
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("residency_number_label")}
        </td>
        <td className="p-2">
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            {residencyNo}
          </span>
          {residencyExpiry && (
            <span className="text-[10px] text-slate-600 block">
              {t("dossier_exp_short")}:{" "}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {String(residencyExpiry).slice(0, 10)}
              </span>
            </span>
          )}
        </td>
      </tr>

      {(phone || room) && (
        <tr className="border-b border-slate-300">
          <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
            {t("phone")}
          </td>
          <td
            colSpan={room ? 1 : 3}
            className={`p-2 ${room ? "border-e border-slate-300" : ""}`}
          >
            {phone ? (
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {phone}
              </span>
            ) : (
              "—"
            )}
          </td>
          {room && (
            <>
              <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
                {t("dossier_room")}
              </td>
              <td className="p-2">
                <span dir="ltr" className="inline-block font-mono tabular-nums">
                  {room}
                </span>
              </td>
            </>
          )}
        </tr>
      )}

      {program && (
        <tr>
          <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
            {t("dossier_program")}
          </td>
          <td colSpan={3} className="p-2">
            {program}
          </td>
        </tr>
      )}
    </tbody>
  );
}
