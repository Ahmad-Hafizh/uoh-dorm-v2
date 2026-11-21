"use client";

import { DocumentRequest, StudentProfile } from "../_lib/types";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function DossierStudentTable({
  state,
  printableDoc,
}: {
  state: DocumentsPageState;
  printableDoc: { doc: DocumentRequest; student: StudentProfile | null };
}) {
  return (
    <tbody>
      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold w-1/4 border-r border-slate-300">
          الاسم الكامل (Full Name)
        </td>
        <td className="p-2 w-1/4 border-r border-slate-300">
          {printableDoc.student?.arabicName ||
            printableDoc.student?.englishName ||
            printableDoc.student?.full_name ||
            printableDoc.doc.user_name}
        </td>
        <td className="p-2 bg-slate-50 font-semibold w-1/4 border-r border-slate-300">
          الرقم الجامعي (University ID)
        </td>
        <td className="p-2 w-1/4 font-mono">
          {printableDoc.student?.universityId || printableDoc.student?.university_id || "—"}
        </td>
      </tr>

      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold border-r border-slate-300">
          الجنسية (Nationality)
        </td>
        <td className="p-2 border-r border-slate-300">
          {printableDoc.student?.nationality || "—"}
        </td>
        <td className="p-2 bg-slate-50 font-semibold border-r border-slate-300">
          رقم جواز السفر (Passport No)
        </td>
        <td className="p-2 font-mono">
          {printableDoc.doc.request_type === "update_passport" &&
          printableDoc.doc.dynamic_data?.new_passport_number
            ? printableDoc.doc.dynamic_data.new_passport_number
            : printableDoc.student?.passport_number ||
              printableDoc.student?.passportNumber ||
              "—"}{" "}
          {printableDoc.student?.passport_expiry && (
            <span className="text-[10px] text-slate-600 block">
              Exp: {printableDoc.student.passport_expiry}
            </span>
          )}
        </td>
      </tr>

      <tr className="border-b border-slate-300">
        <td className="p-2 bg-slate-50 font-semibold border-r border-slate-300">
          نوع الهوية (Residency Type)
        </td>
        <td className="p-2 border-r border-slate-300 font-bold">
          {(printableDoc.student?.residency_type || printableDoc.student?.residencyType) ===
          "STUDENT_VISA"
            ? "Student Visa (تأشيرة طالب)"
            : "Iqomah (إقامة نظامية)"}
        </td>
        <td className="p-2 bg-slate-50 font-semibold border-r border-slate-300">
          رقم الهوية (Identity Number)
        </td>
        <td className="p-2 font-mono">
          {printableDoc.student?.residency_number || printableDoc.student?.residencyNumber || "—"}{" "}
          {printableDoc.student?.residency_expiry && (
            <span className="text-[10px] text-slate-600 block">
              Exp: {printableDoc.student.residency_expiry}
            </span>
          )}
        </td>
      </tr>

      {/* Additional row for Update Passport details */}
      {printableDoc.doc.request_type === "update_passport" && printableDoc.doc.dynamic_data && (
        <tr className="border-b border-slate-300 bg-amber-50/40">
          <td className="p-2 font-semibold border-r border-slate-300">
            بيانات الجواز المحدث (New Passport Details)
          </td>
          <td colSpan={3} className="p-2">
            <span className="font-bold">Passport:</span>{" "}
            <span className="font-mono">{printableDoc.doc.dynamic_data.new_passport_number}</span> |{" "}
            <span className="font-bold">Issue:</span>{" "}
            <span className="font-mono">{printableDoc.doc.dynamic_data.date_of_issue}</span> |{" "}
            <span className="font-bold">Expiry:</span>{" "}
            <span className="font-mono">{printableDoc.doc.dynamic_data.date_of_expiry}</span> |{" "}
            <span className="font-bold">Office:</span>{" "}
            <span>{printableDoc.doc.dynamic_data.issuing_office}</span>
          </td>
        </tr>
      )}

      {/* Flight Ticket Details */}
      {printableDoc.doc.dynamic_data?.destination && (
        <tr className="border-b border-slate-300 bg-sky-50/40">
          <td className="p-2 font-semibold border-r border-slate-300">
            بيانات التذكرة (Flight Ticket)
          </td>
          <td colSpan={3} className="p-2">
            <span className="font-bold">Route:</span> Hail (HAS) ➔{" "}
            {printableDoc.doc.dynamic_data.destination} | <span className="font-bold">Type:</span>{" "}
            {printableDoc.doc.dynamic_data.trip_type === "round_trip"
              ? "Round Trip (ذهاب وعودة)"
              : "One Way (ذهاب فقط)"}{" "}
            | <span className="font-bold">Departure:</span>{" "}
            <span className="font-mono">{printableDoc.doc.dynamic_data.departure_date}</span>
            {printableDoc.doc.dynamic_data.trip_type === "round_trip" &&
              printableDoc.doc.dynamic_data.return_date && (
                <>
                  {" "}
                  | <span className="font-bold">Return:</span>{" "}
                  <span className="font-mono">{printableDoc.doc.dynamic_data.return_date}</span>
                </>
              )}
          </td>
        </tr>
      )}

      {/* Exit/Re-entry Visa Validity Details */}
      {printableDoc.doc.request_type === "exit_reentry_visa" &&
        printableDoc.doc.dynamic_data?.visa_validity_type && (
          <tr className="border-b border-slate-300 bg-purple-50/40">
            <td className="p-2 font-semibold border-r border-slate-300">
              صلاحية التأشيرة (Visa Validity)
            </td>
            <td colSpan={3} className="p-2">
              <span className="font-bold">Type:</span>{" "}
              {printableDoc.doc.dynamic_data.visa_validity_type === "return_before"
                ? "Return To KSA Before (العودة للمملكة قبل)"
                : "Duration in Days (المدة بالأيام)"}{" "}
              | <span className="font-bold">Value:</span>{" "}
              <span className="font-mono font-bold">
                {printableDoc.doc.dynamic_data.visa_validity_type === "return_before"
                  ? printableDoc.doc.dynamic_data.return_to_ksa_before
                  : `${printableDoc.doc.dynamic_data.duration_days} Days`}
              </span>
              {printableDoc.doc.dynamic_data.resident_id_expiry && (
                <>
                  {" "}
                  | <span className="font-bold">Iqomah Expiry Ref:</span>{" "}
                  <span className="font-mono">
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
            <td className="p-2 font-semibold border-r border-slate-300">
              بيانات خطاب القيد (Letter Details)
            </td>
            <td colSpan={3} className="p-2">
              <span className="font-bold">جهة التوجيه (Addressed To):</span>{" "}
              <span className="font-medium">
                {printableDoc.doc.dynamic_data.addressed_to === "Other"
                  ? printableDoc.doc.dynamic_data.addressed_to_other || "Other"
                  : printableDoc.doc.dynamic_data.addressed_to}
              </span>{" "}
              | <span className="font-bold">اللغة (Language):</span>{" "}
              <span>
                {printableDoc.doc.dynamic_data.letter_language === "ar"
                  ? "العربية (Arabic)"
                  : "الإنجليزية (English)"}
              </span>{" "}
              | <span className="font-bold">طريقة الاستلام (Delivery):</span>{" "}
              <span>
                {printableDoc.doc.dynamic_data.delivery_method === "softcopy"
                  ? "نسخة إلكترونية (Softcopy PDF)"
                  : "نسخة ورقية مختومة (Hardcopy Pick up)"}
              </span>
            </td>
          </tr>
        )}

      {printableDoc.doc.notes && (
        <tr>
          <td className="p-2 bg-slate-50 font-semibold border-r border-slate-300">
            الملاحظات (Notes)
          </td>
          <td colSpan={3} className="p-2">
            {printableDoc.doc.notes}
          </td>
        </tr>
      )}
    </tbody>
  );
}
