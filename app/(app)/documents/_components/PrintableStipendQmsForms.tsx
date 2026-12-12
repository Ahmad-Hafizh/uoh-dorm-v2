"use client";

import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { buildDefaultStipendPetitionAr } from "@/lib/documents/service-registry";
import type { SystemSettingData } from "@/lib/print-settings";
import type { DocumentRequest, StudentProfile } from "../_lib/types";

export type StipendQmsVariant = "FORM_15_40" | "FORM_15_30" | "BOTH";

export interface PrintableStipendQmsFormsProps {
  request: DocumentRequest | null;
  student: StudentProfile | null;
  printSettings: SystemSettingData;
  variant: StipendQmsVariant;
  includeHeaderFooter: boolean;
}

function formatYmdSlash(isoDate?: string | null): string {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate).slice(0, 10).replace(/-/g, "/");
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

function QmsHeader({
  procedureNo,
  printSettings,
}: {
  procedureNo: "HU-QMS-F-15/40" | "HU-QMS-F-15/30";
  printSettings: SystemSettingData;
}) {
  return (
    <div className="mb-4 print-avoid-break">
      {/* Official Bilingual Top Header: Arabic Right, Logo Center, English Left */}
      <div
        dir="rtl"
        className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-3"
      >
        <div dir="rtl" className="text-start space-y-0.5 w-[38%]">
          <div className="text-sm font-bold font-arabic text-slate-950">
            المملكة العربية السعودية
          </div>
          <div className="text-xs font-semibold font-arabic text-slate-800">وزارة التعليم</div>
          <div className="text-xs font-semibold font-arabic text-slate-800">جامعة حائل</div>
        </div>

        <div className="flex items-center justify-center w-[24%] shrink-0">
          {printSettings.print_logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileDownloadUrl(printSettings.print_logo_url)}
              alt="University of Hail"
              className="h-14 w-14 object-contain"
            />
          ) : (
            <div className="h-14 w-14" aria-hidden="true" />
          )}
        </div>

        <div dir="ltr" className="text-start space-y-0.5 w-[38%]">
          <div className="text-xs font-bold text-slate-950">Kingdom of Saudi Arabia</div>
          <div className="text-[11px] font-semibold text-slate-800">Ministry of Education</div>
          <div className="text-[11px] font-semibold text-slate-800">University of Hail</div>
        </div>
      </div>

      {/* QMS Procedure Metadata Bar */}
      <table
        dir="ltr"
        className="w-full border-collapse border-x border-b border-slate-700 text-[10px] tabular-nums"
      >
        <tbody>
          <tr className="bg-slate-50">
            <td className="border-e border-slate-700 px-2 py-1 font-semibold">
              Procedure NO.: <span className="font-mono font-bold">{procedureNo}</span>
            </td>
            <td className="border-e border-slate-700 px-2 py-1 font-semibold">
              Issue NO.: <span className="font-mono font-bold">01</span>
            </td>
            <td className="border-e border-slate-700 px-2 py-1 font-semibold">
              Issue Date: <span className="font-mono font-bold">22/03/2022</span>
            </td>
            <td className="border-e border-slate-700 px-2 py-1 font-semibold">
              Revision NO.: <span className="font-mono font-bold">1</span>
            </td>
            <td className="px-2 py-1 font-semibold">
              Revision Date: <span className="font-mono font-bold">22/11/2022</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function QmsFooter({ printSettings }: { printSettings: SystemSettingData }) {
  return (
    <div
      dir="rtl"
      className="mt-auto pt-4 border-t border-slate-400 text-center space-y-1 print-avoid-break"
    >
      <div className="text-[11px] font-semibold font-arabic text-slate-700">
        ضمن وثائق عمادة القبول والتسجيل 1443هـ / 2022م
      </div>
      {printSettings.print_footer_text?.trim() && (
        <div className="text-[10px] font-arabic text-slate-600">
          {printSettings.print_footer_text.trim()}
        </div>
      )}
    </div>
  );
}

export function PrintableStipendQmsForms({
  request,
  student,
  printSettings,
  variant,
  includeHeaderFooter,
}: PrintableStipendQmsFormsProps) {
  if (!request) return null;

  const snap = request.studentSnapshot ?? null;
  const dyn =
    request.dynamic_data && typeof request.dynamic_data === "object"
      ? request.dynamic_data
      : {};

  // Snapshot-first identity resolution with legacy student fallback
  const studentName =
    snap?.nameAr ||
    student?.arabicName ||
    snap?.nameEn ||
    student?.englishName ||
    student?.full_name ||
    request.user_name ||
    "—";
  const universityId =
    snap?.universityId || student?.universityId || student?.university_id || "—";
  const phone = snap?.phone || student?.phone || "—";
  const residencyNumber =
    snap?.residencyNumber || student?.residencyNumber || student?.residency_number || "—";

  const college =
    typeof dyn.college === "string" && dyn.college.trim() ? dyn.college.trim() : "—";
  const major =
    (typeof dyn.major === "string" && dyn.major.trim()) ||
    snap?.programNameAr ||
    snap?.programName ||
    student?.programStudy ||
    student?.program_study ||
    "—";
  const lastStipendReceived =
    typeof dyn.last_stipend_received === "string" && dyn.last_stipend_received.trim()
      ? dyn.last_stipend_received.trim()
      : "—";
  const requestReason =
    typeof dyn.request_reason === "string" && dyn.request_reason.trim()
      ? dyn.request_reason.trim()
      : "";
  const petitionText =
    typeof dyn.petition_text === "string" && dyn.petition_text.trim()
      ? dyn.petition_text.trim()
      : buildDefaultStipendPetitionAr({
          stipendReason: typeof dyn.stipend_reason === "string" ? dyn.stipend_reason : undefined,
          studentName: studentName === "—" ? "" : studentName,
          universityId: universityId === "—" ? "" : universityId,
          college: college === "—" ? "" : college,
          major: major === "—" ? "" : major,
          lastStipendReceived: lastStipendReceived === "—" ? "" : lastStipendReceived,
          requestReason,
        });

  const submittedDate = formatYmdSlash(request.created_at);
  const hasIdentityScans = Boolean(
    snap?.passportFileId ||
      snap?.residencyFileId ||
      student?.passport_file_id ||
      student?.residency_file_id ||
      student?.iqomah_file_id,
  );
  const ibanStr = typeof dyn.iban === "string" && dyn.iban.trim() ? dyn.iban.trim() : "";
  const hasIbanAttachment = Boolean(ibanStr || dyn.iban_file_id);
  const extraAttachmentsCount = (request.attachment_file_ids ?? []).filter(
    (fid) => fid && fid !== dyn.iban_file_id,
  ).length;

  const attachmentsList: string[] = [];
  if (hasIdentityScans) {
    attachmentsList.push("صورة الإقامة / هوية الزائر وجواز السفر");
  }
  if (hasIbanAttachment) {
    attachmentsList.push(
      ibanStr ? `شهادة الآيبان البنكي (${ibanStr})` : "شهادة الآيبان البنكي",
    );
  }
  if (extraAttachmentsCount > 0) {
    attachmentsList.push(`مرفقات داعمة إضافية (${extraAttachmentsCount})`);
  }

  const show1540 = variant === "FORM_15_40" || variant === "BOTH";
  const show1530 = variant === "FORM_15_30" || variant === "BOTH";
  const pagePaddingClass = includeHeaderFooter
    ? "px-7 py-6 min-h-[270mm]"
    : "px-7 pt-[28mm] pb-[18mm] min-h-[270mm]";

  return (
    <div
      id="stipend-qms-print-root"
      dir="rtl"
      className="hidden print:static print:inset-auto print:overflow-visible bg-white text-black font-arabic"
    >
      {/* ─── PAGE 1: HU-QMS-F-15/40 (Delayed Stipend Form) ─── */}
      {show1540 && (
        <section
          className={`flex flex-col justify-between ${pagePaddingClass}`}
          data-testid="qms-page-15-40"
        >
          <div>
            {includeHeaderFooter && (
              <QmsHeader procedureNo="HU-QMS-F-15/40" printSettings={printSettings} />
            )}

            {/* Form Title Block */}
            <div className="text-center mb-5 space-y-1">
              <div className="text-sm font-bold text-slate-800">عمادة القبول والتسجيل</div>
              <h1 className="text-lg font-extrabold text-slate-950 underline underline-offset-4">
                نموذج إضافة مكافأة متأخرة
              </h1>
            </div>

            {/* Student Identity & Academic Table */}
            <table className="w-full border-collapse border border-slate-800 text-xs mb-4">
              <tbody>
                <tr className="border-b border-slate-800">
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[14%]">
                    اسم الطالب
                  </td>
                  <td className="p-2 border-e border-slate-800 w-[26%] font-semibold">
                    {studentName}
                  </td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[14%]">
                    الرقم الأكاديمي
                  </td>
                  <td className="p-2 border-e border-slate-800 w-[16%]">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {universityId}
                    </span>
                  </td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[12%]">
                    رقم الجوال
                  </td>
                  <td className="p-2 w-[18%]">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {phone}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800">الكلية</td>
                  <td className="p-2 border-e border-slate-800">{college}</td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800">التخصص</td>
                  <td className="p-2 border-e border-slate-800">{major}</td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800">
                    آخر مكافأة تم استلامها
                  </td>
                  <td className="p-2">{lastStipendReceived}</td>
                </tr>
              </tbody>
            </table>

            {/* Request Reasons Box */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 text-xs font-bold">
                أسباب الطلب
              </div>
              <div className="p-3 min-h-[110px] text-xs leading-7 whitespace-pre-wrap">
                {requestReason ? (
                  requestReason
                ) : (
                  <div className="space-y-5 pt-2" aria-hidden="true">
                    <div className="border-b border-dotted border-slate-400" />
                    <div className="border-b border-dotted border-slate-400" />
                    <div className="border-b border-dotted border-slate-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Official College / Administration Action Box (ALWAYS BLANK FOR STAMP & SIGNATURE) */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 flex items-center justify-between text-xs font-bold">
                <span>سعادة مدير إدارة المكافآت الطلابية</span>
                <span>إجراء الكلية / الإدارة</span>
              </div>
              <div className="p-3 min-h-[120px] flex flex-col justify-between">
                <div className="space-y-6 pt-3" aria-hidden="true">
                  <div className="border-b border-dotted border-slate-400" />
                  <div className="border-b border-dotted border-slate-400" />
                </div>
                <div className="grid grid-cols-3 gap-4 pt-6 text-xs font-bold text-slate-900">
                  <div>جهة الطلب / كلية / إدارة: .......................</div>
                  <div>التوقيع: .............................</div>
                  <div className="text-center">الختم</div>
                </div>
              </div>
            </div>

            {/* Official Stipend Department Action Box (ALWAYS BLANK) */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 text-xs font-bold">
                إجراء إدارة المكافآت
              </div>
              <div className="p-4 space-y-6 text-xs">
                <div className="flex items-center gap-10 font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <span className="text-base leading-none">○</span>
                    <span>الموافقة على صحة الطلب</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="text-base leading-none">○</span>
                    <span>عدم الموافقة</span>
                  </span>
                </div>
                <div className="space-y-5" aria-hidden="true">
                  <div className="border-b border-dotted border-slate-400" />
                </div>
                <div className="flex items-center justify-end pt-4">
                  <div className="text-center min-w-[200px] space-y-6">
                    <div className="font-bold">مدير إدارة المكافآت الطلابية</div>
                    <div className="border-b border-dotted border-slate-600" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {includeHeaderFooter && <QmsFooter printSettings={printSettings} />}
        </section>
      )}

      {/* ─── PAGE 2: HU-QMS-F-15/30 (Stipend Petition Form) ─── */}
      {show1530 && (
        <section
          className={`flex flex-col justify-between ${pagePaddingClass}`}
          style={
            variant === "BOTH"
              ? { breakBefore: "page", pageBreakBefore: "always" }
              : undefined
          }
          data-testid="qms-page-15-30"
        >
          <div>
            {includeHeaderFooter && (
              <QmsHeader procedureNo="HU-QMS-F-15/30" printSettings={printSettings} />
            )}

            {/* Form Title Block */}
            <div className="text-center mb-5 space-y-1">
              <div className="text-sm font-bold text-slate-800">عمادة القبول والتسجيل</div>
              <h1 className="text-lg font-extrabold text-slate-950 underline underline-offset-4">
                نموذج تقديم معروض لإدارة المكافآت
              </h1>
            </div>

            {/* Identity Table */}
            <table className="w-full border-collapse border border-slate-800 text-xs mb-4">
              <tbody>
                <tr className="border-b border-slate-800">
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[14%]">
                    اسم الطالب
                  </td>
                  <td className="p-2 border-e border-slate-800 w-[26%] font-semibold">
                    {studentName}
                  </td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[14%]">
                    الرقم الأكاديمي
                  </td>
                  <td className="p-2 border-e border-slate-800 w-[16%]">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {universityId}
                    </span>
                  </td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800 w-[14%]">
                    السجل المدني
                  </td>
                  <td className="p-2 w-[16%]">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {residencyNumber}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800">
                    رقم الجوال
                  </td>
                  <td colSpan={2} className="p-2 border-e border-slate-800">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {phone}
                    </span>
                  </td>
                  <td className="bg-slate-100 font-bold p-2 border-e border-slate-800">التاريخ</td>
                  <td colSpan={2} className="p-2">
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                      {submittedDate}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Petition Text Box */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 text-xs font-bold">
                نص المعروض
              </div>
              <div className="p-3.5 min-h-[190px] text-xs leading-7 whitespace-pre-wrap">
                {petitionText}
              </div>
            </div>

            {/* Attachments Box */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 text-xs font-bold">
                المرفقات
              </div>
              <div className="p-3 min-h-[54px] text-xs">
                {attachmentsList.length > 0 ? (
                  <ul className="list-disc ps-5 space-y-1">
                    {attachmentsList.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-slate-500">—</div>
                )}
              </div>
            </div>

            {/* Student Signature Row (Blank for Physical Signature) */}
            <div className="flex items-center justify-end mb-5 px-2 text-xs font-bold print-avoid-break">
              <div className="min-w-[240px]">
                توقيع الطالب: ........................................
              </div>
            </div>

            {/* Official Stipend Department Section (ALWAYS BLANK) */}
            <div className="border border-slate-800 mb-4 print-avoid-break">
              <div className="bg-slate-100 border-b border-slate-800 px-3 py-1.5 text-xs font-bold">
                إدارة المكافآت الطلابية
              </div>
              <div className="p-3.5 min-h-[125px] flex flex-col justify-between text-xs">
                <div>
                  <div className="font-bold mb-3">الإجراء:</div>
                  <div className="space-y-6" aria-hidden="true">
                    <div className="border-b border-dotted border-slate-400" />
                    <div className="border-b border-dotted border-slate-400" />
                  </div>
                </div>
                <div className="flex items-center justify-end pt-5">
                  <div className="text-center min-w-[220px] space-y-5">
                    <div className="font-bold">اسم وتوقيع الموظف المختص</div>
                    <div className="border-b border-dotted border-slate-600" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {includeHeaderFooter && <QmsFooter printSettings={printSettings} />}
        </section>
      )}
    </div>
  );
}
