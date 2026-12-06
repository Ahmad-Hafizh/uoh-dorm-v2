"use client";

import { ArrowRight } from "lucide-react";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierStudentTable({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  const { t } = state;
  const passportNo =
    printableDoc.doc.request_type === "update_passport" &&
    printableDoc.doc.dynamic_data?.new_passport_number
      ? printableDoc.doc.dynamic_data.new_passport_number
      : printableDoc.student?.passport_number || printableDoc.student?.passportNumber || "—";
  const residencyNo =
    printableDoc.student?.residency_number || printableDoc.student?.residencyNumber || "—";
  const universityId =
    printableDoc.student?.universityId || printableDoc.student?.university_id || "—";
  const isStudentVisa =
    (printableDoc.student?.residency_type || printableDoc.student?.residencyType) ===
    "STUDENT_VISA";

  return (
    <tbody>
      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
          {t("full_name")}
        </td>
        <td className="p-2 w-1/4 border-e border-slate-300">
          {printableDoc.student?.arabicName ||
            printableDoc.student?.englishName ||
            printableDoc.student?.full_name ||
            printableDoc.doc.user_name}
        </td>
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
        <td className="p-2 border-e border-slate-300">
          {printableDoc.student?.nationality || "—"}
        </td>
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("passport_number")}
        </td>
        <td className="p-2">
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            {passportNo}
          </span>
          {printableDoc.student?.passport_expiry && (
            <span className="text-[10px] text-slate-600 block">
              {t("dossier_exp_short")}:{" "}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {printableDoc.student.passport_expiry}
              </span>
            </span>
          )}
        </td>
      </tr>

      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("residency_type_label")}
        </td>
        <td className="p-2 border-e border-slate-300 font-bold">
          {isStudentVisa ? t("residency_student_visa") : t("residency_iqomah")}
        </td>
        <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
          {t("residency_number_label")}
        </td>
        <td className="p-2">
          <span dir="ltr" className="inline-block font-mono tabular-nums">
            {residencyNo}
          </span>
          {printableDoc.student?.residency_expiry && (
            <span className="text-[10px] text-slate-600 block">
              {t("dossier_exp_short")}:{" "}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {printableDoc.student.residency_expiry}
              </span>
            </span>
          )}
        </td>
      </tr>

      {printableDoc.student?.phone && (
        <tr className="border-b border-slate-300">
          <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">
            {t("phone")}
          </td>
          <td colSpan={3} className="p-2">
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {printableDoc.student.phone}
            </span>
          </td>
        </tr>
      )}

      {/* Additional row for Update Passport details */}
      {printableDoc.doc.request_type === "update_passport" && printableDoc.doc.dynamic_data && (
        <tr className="border-b border-slate-300 bg-amber-50/40">
          <td className="p-2 font-semibold border-e border-slate-300">
            {t("dossier_new_passport_details")}
          </td>
          <td colSpan={3} className="p-2">
            <span className="font-bold">{t("dossier_passport_short")}:</span>{" "}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {printableDoc.doc.dynamic_data.new_passport_number}
            </span>{" "}
            | <span className="font-bold">{t("dossier_issue_short")}:</span>{" "}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {printableDoc.doc.dynamic_data.date_of_issue}
            </span>{" "}
            | <span className="font-bold">{t("dossier_expiry_short")}:</span>{" "}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {printableDoc.doc.dynamic_data.date_of_expiry}
            </span>{" "}
            | <span className="font-bold">{t("dossier_office_short")}:</span>{" "}
            <span>{printableDoc.doc.dynamic_data.issuing_office}</span>
          </td>
        </tr>
      )}

      {/* Flight Ticket Details */}
      {printableDoc.doc.dynamic_data?.destination && (
        <tr className="border-b border-slate-300 bg-sky-50/40">
          <td className="p-2 font-semibold border-e border-slate-300">
            {t("dossier_flight_ticket")}
          </td>
          <td colSpan={3} className="p-2">
            <span className="font-bold">{t("route")}:</span>{" "}
            <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
              <span>Hail (HAS)</span>
              <ArrowRight className="h-3 w-3 shrink-0" />
              <span>{printableDoc.doc.dynamic_data.destination}</span>
            </span>{" "}
            | <span className="font-bold">{t("dossier_type_short")}:</span>{" "}
            {printableDoc.doc.dynamic_data.trip_type === "round_trip"
              ? t("round_trip")
              : t("one_way")}{" "}
            | <span className="font-bold">{t("dossier_departure_short")}:</span>{" "}
            <span dir="ltr" className="inline-block font-mono tabular-nums">
              {printableDoc.doc.dynamic_data.departure_date}
            </span>
            {printableDoc.doc.dynamic_data.trip_type === "round_trip" &&
              printableDoc.doc.dynamic_data.return_date && (
                <>
                  {" "}
                  | <span className="font-bold">{t("dossier_return_short")}:</span>{" "}
                  <span dir="ltr" className="inline-block font-mono tabular-nums">
                    {printableDoc.doc.dynamic_data.return_date}
                  </span>
                </>
              )}
          </td>
        </tr>
      )}

      {/* Exit/Re-entry Visa Validity Details */}
      {printableDoc.doc.request_type === "exit_reentry_visa" &&
        printableDoc.doc.dynamic_data?.visa_validity_type && (
          <tr className="border-b border-slate-300 bg-purple-50/40">
            <td className="p-2 font-semibold border-e border-slate-300">{t("visa_validity")}</td>
            <td colSpan={3} className="p-2">
              <span className="font-bold">{t("dossier_type_short")}:</span>{" "}
              {printableDoc.doc.dynamic_data.visa_validity_type === "return_before"
                ? t("return_to_ksa_before")
                : t("duration_in_days")}{" "}
              | <span className="font-bold">{t("dossier_value_short")}:</span>{" "}
              <span dir="ltr" className="inline-block font-mono font-bold tabular-nums">
                {printableDoc.doc.dynamic_data.visa_validity_type === "return_before"
                  ? printableDoc.doc.dynamic_data.return_to_ksa_before
                  : `${printableDoc.doc.dynamic_data.duration_days} ${t("days")}`}
              </span>
              {printableDoc.doc.dynamic_data.resident_id_expiry && (
                <>
                  {" "}
                  | <span className="font-bold">{t("dossier_iqomah_expiry_ref")}:</span>{" "}
                  <span dir="ltr" className="inline-block font-mono tabular-nums">
                    {printableDoc.doc.dynamic_data.resident_id_expiry}
                  </span>
                </>
              )}
            </td>
          </tr>
        )}

      {/* Letter of Enrollment Details */}
      {printableDoc.doc.request_type === "letter_of_enrollment" &&
        printableDoc.doc.dynamic_data?.addressed_to && (
          <tr className="border-b border-slate-300 bg-emerald-50/40">
            <td className="p-2 font-semibold border-e border-slate-300">
              {t("dossier_letter_details")}
            </td>
            <td colSpan={3} className="p-2">
              <span className="font-bold">{t("addressed_to")}:</span>{" "}
              <span className="font-medium">
                {printableDoc.doc.dynamic_data.addressed_to === "Other"
                  ? printableDoc.doc.dynamic_data.addressed_to_other || t("other")
                  : printableDoc.doc.dynamic_data.addressed_to}
              </span>{" "}
              | <span className="font-bold">{t("dossier_language_short")}:</span>{" "}
              <span>
                {printableDoc.doc.dynamic_data.letter_language === "ar"
                  ? t("arabic_lang")
                  : t("english_lang")}
              </span>{" "}
              | <span className="font-bold">{t("dossier_delivery_short")}:</span>{" "}
              <span>
                {printableDoc.doc.dynamic_data.delivery_method === "softcopy"
                  ? t("softcopy")
                  : t("hardcopy")}
              </span>
            </td>
          </tr>
        )}

      {printableDoc.doc.notes && (
        <tr>
          <td className="p-2 bg-slate-50 font-semibold border-e border-slate-300">{t("notes")}</td>
          <td colSpan={3} className="p-2">
            {printableDoc.doc.notes}
          </td>
        </tr>
      )}
    </tbody>
  );
}
