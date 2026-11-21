"use client";

import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { DocumentsPageState } from "../_lib/useDocumentsPage";

export function PrintPreviewLetterhead({ state }: { state: DocumentsPageState }) {
  const {
    printLayoutStyle,
    printLetterheadUrl,
    printHeaderTitleAr,
    printHeaderSubtitleAr,
    printLogoUrl,
    printHeaderTitleEn,
    printHeaderSubtitleEn,
  } = state;
  return (
    <div>
      {printLayoutStyle === "custom_image" ? (
        <div className="border-b-2 border-slate-900 pb-3 mb-4 text-center">
          {printLetterheadUrl ? (
            <img
              src={fileDownloadUrl(printLetterheadUrl)}
              alt="Letterhead Preview"
              className="w-full max-h-20 object-contain mx-auto"
            />
          ) : (
            <div className="h-16 flex items-center justify-center border-2 border-dashed border-slate-300 rounded text-slate-400 text-xs">
              لم يتم رفع صورة الكليشة بعد (قم برفعها في تبويب المحرر)
            </div>
          )}
          <div className="text-center mt-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wide underline decoration-1 underline-offset-2">
              استمارة طلب وثيقة وبيانات الإقامة والجوازات
            </h2>
            <div className="text-[9px] font-bold text-slate-700 uppercase tracking-widest mt-0.5">
              Official Document & Immigration Request Dossier
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b-2 border-slate-900 pb-3 mb-4">
          <div className="flex items-center justify-between gap-2">
            {/* Arabic Right Header */}
            <div className="text-right space-y-0.5 max-w-[38%]">
              <div className="text-xs font-bold font-arabic leading-tight">
                {printHeaderTitleAr || "المملكة العربية السعودية"}
              </div>
              {(
                printHeaderSubtitleAr ||
                "وزارة التعليم\nجامعة حائل\nعمادة شؤون الطلاب · إدارة الإسكان الطلابي"
              )
                .split("\n")
                .filter(Boolean)
                .map((line, idx) => (
                  <div
                    key={idx}
                    className="text-[10px] font-semibold font-arabic leading-tight text-slate-800"
                  >
                    {line}
                  </div>
                ))}
            </div>

            {/* Center Logo */}
            <div className="text-center px-2 shrink-0">
              {printLogoUrl ? (
                <img
                  src={fileDownloadUrl(printLogoUrl)}
                  alt="University Logo"
                  className="w-12 h-12 object-contain mx-auto"
                />
              ) : (
                <div className="w-12 h-12 mx-auto rounded-full border-2 border-slate-800 flex items-center justify-center font-bold text-xs text-slate-900">
                  UoH
                </div>
              )}
              <div className="text-[8px] font-bold uppercase tracking-wider text-slate-700 mt-0.5">
                University of Hail
              </div>
            </div>

            {/* English Left Header */}
            <div className="text-left space-y-0.5 max-w-[38%]" dir="ltr">
              <div className="text-xs font-bold leading-tight">
                {printHeaderTitleEn || "Kingdom of Saudi Arabia"}
              </div>
              {(
                printHeaderSubtitleEn ||
                "Ministry of Education\nUniversity of Hail\nDeanship of Student Affairs · Housing Admin"
              )
                .split("\n")
                .filter(Boolean)
                .map((line, idx) => (
                  <div key={idx} className="text-[10px] font-semibold leading-tight text-slate-800">
                    {line}
                  </div>
                ))}
            </div>
          </div>

          <div className="text-center mt-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wide underline decoration-1 underline-offset-2">
              استمارة طلب وثيقة وبيانات الإقامة والجوازات
            </h2>
            <div className="text-[9px] font-bold text-slate-700 uppercase tracking-widest mt-0.5">
              Official Document & Immigration Request Dossier
            </div>
          </div>
        </div>
      )}

      {/* Meta Info Bar */}
      <div className="flex items-center justify-between text-[9px] mb-3 pb-1 border-b border-slate-200">
        <div>
          <span className="font-semibold">رقم الطلب (Doc Ref):</span>{" "}
          <span className="font-mono font-bold">REQ-SAMPLE-01</span>
        </div>
        <div>
          <span className="font-semibold">نوع الطلب (Type):</span>{" "}
          <span>خطاب قيد (Letter of Enrollment)</span>
        </div>
        <div>
          <span className="font-semibold">التاريخ (Date):</span>{" "}
          <span className="font-mono">{new Date().toLocaleDateString("en-CA")}</span>
        </div>
      </div>

      {/* Section 1: Dummy Student Info */}
      <div className="mb-3">
        <div className="text-[9px] font-bold text-slate-800 uppercase tracking-wide mb-1 bg-slate-100 p-1 rounded">
          1. بيانات الطالب مقدم الطلب (Student Information)
        </div>
        <table className="w-full border-collapse border border-slate-300 text-[9px]">
          <tbody>
            <tr>
              <td className="border border-slate-300 px-1.5 py-1 font-semibold bg-slate-50 w-1/4">
                اسم الطالب (Name)
              </td>
              <td className="border border-slate-300 px-1.5 py-1">
                عبدالرحمن محمد الشمري (Abdulrahman Al-Shammari)
              </td>
              <td className="border border-slate-300 px-1.5 py-1 font-semibold bg-slate-50 w-1/4">
                الرقم الجامعي (ID)
              </td>
              <td className="border border-slate-300 px-1.5 py-1 font-mono">441100234</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-1.5 py-1 font-semibold bg-slate-50">
                نوع الإقامة (Residency)
              </td>
              <td className="border border-slate-300 px-1.5 py-1">إقامة نظامية (IQOMAH)</td>
              <td className="border border-slate-300 px-1.5 py-1 font-semibold bg-slate-50">
                رقم الإقامة / الجواز
              </td>
              <td className="border border-slate-300 px-1.5 py-1 font-mono">
                2458991204 / K984321
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 2: Dummy Request Details */}
      <div className="mb-3">
        <div className="text-[9px] font-bold text-slate-800 uppercase tracking-wide mb-1 bg-slate-100 p-1 rounded">
          2. تفاصيل المعاملة والمرفقات (Request Details & Attachments)
        </div>
        <div className="border border-slate-200 rounded p-2 bg-slate-50/50 text-[9px] space-y-1">
          <div>
            <span className="font-semibold">الجهة الموجه إليها:</span> مصرف الراجحي (Bank)
          </div>
          <div>
            <span className="font-semibold">لغة الخطاب:</span> العربية (Arabic)
          </div>
          <div>
            <span className="font-semibold">طريقة الاستلام:</span> نسخة رقمية (Softcopy via app)
          </div>
        </div>
      </div>
    </div>
  );
}
