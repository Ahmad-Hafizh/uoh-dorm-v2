"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Pencil, Lock } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";
import { toast } from "sonner";
import { getCountryLabel } from "@/constants/countries";
import { ProfilePageState } from "../_lib/useProfilePage";
import { Row } from "./Row";

export function StudentDetails({ state }: { state: ProfilePageState }) {
  const {
    isViewingStudent,
    t,
    openEditModal,
    lang,
    arabicName,
    englishName,
    universityId,
    arrivalDate,
    programStudy,
    academicYear,
    residenceStatus,
    roomNumber,
    address,
    profile,
    passportNumber,
    passportExpiry,
    residencyType,
    iqamahNumber,
    iqamahExpiry,
    isStaffOrAdmin,
    adminNotes,
    canEditField,
    patchFile,
  } = state;
  return (
    <>
      {isViewingStudent && (
        <>
          {/* Data Grid Card */}
          <Card className="p-6 border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                {t("student")} {t("profile")}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={openEditModal}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-slate-900 gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{lang === "ar" ? "تعديل" : t("edit")}</span>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              {/* Arabic Name & English Name */}
              <Row label={lang === "ar" ? "الاسم بالعربي" : t("arabic_name")} value={arabicName} />
              <Row
                label={lang === "ar" ? "الاسم بالإنجليزية" : t("english_name")}
                value={englishName}
              />

              {/* University ID & Arrival Date */}
              <Row
                label={lang === "ar" ? "الرقم الجامعي" : t("university_id")}
                value={String(universityId)}
              />
              <Row label={lang === "ar" ? "تاريخ الوصول" : t("arrival_date")} value={arrivalDate} />

              {/* Academic info */}
              <Row
                label={lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
                value={programStudy}
              />
              <Row
                label={lang === "ar" ? "السنة الدراسية" : t("academic_year")}
                value={academicYear}
              />

              {/* Conditional Residence Status: Room Number or Residence Address */}
              {residenceStatus === "INSIDE_SAKAN" ? (
                <Row label={lang === "ar" ? "رقم الغرفة" : t("room_number")} value={roomNumber} />
              ) : (
                <Row
                  label={lang === "ar" ? "عنوان السكن" : t("residence_address")}
                  value={address}
                />
              )}

              {/* Nationality & Phone */}
              <Row
                label={lang === "ar" ? "الجنسية" : t("nationality")}
                value={profile?.nationality ? getCountryLabel(profile.nationality, lang) : "—"}
              />
              <Row
                label={lang === "ar" ? "رقم الهاتف" : t("phone")}
                value={profile?.phone || "—"}
              />

              {/* Passport details */}
              <Row label={lang === "ar" ? "رقم الجواز" : t("passport")} value={passportNumber} />
              <Row
                label={lang === "ar" ? "انتهاء الجواز" : t("passport_expiry")}
                value={passportExpiry}
              />

              {/* Iqamah / Residency details — label adapts to residency type */}
              <Row
                label={
                  residencyType === "STUDENT_VISA"
                    ? lang === "ar"
                      ? "رقم فيزا الطالب"
                      : "Nomor Visa Pelajar"
                    : lang === "ar"
                      ? "رقم الإقامة"
                      : "Nomor Iqomah"
                }
                value={iqamahNumber}
              />
              <Row
                label={
                  residencyType === "STUDENT_VISA"
                    ? lang === "ar"
                      ? "انتهاء فيزا الطالب"
                      : "Visa Expiry"
                    : lang === "ar"
                      ? "انتهاء الإقامة"
                      : t("iqomah_expiry")
                }
                value={iqamahExpiry}
              />

              {/* Role-Based Access: Render Admin Notes ONLY IF current session user has role === 'ADMIN' or role === 'STAFF' */}
              {isStaffOrAdmin && (
                <Row
                  label={lang === "ar" ? "ملاحظات" : t("admin_notes")}
                  value={adminNotes || "—"}
                  className="sm:col-span-2"
                />
              )}
            </div>
          </Card>

          {/* Student Documents Upload Section */}
          <Card className="p-6 border-slate-200" data-testid="my-documents-section">
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                {t("my_documents")}
              </div>
              {!canEditField("allowDocumentsUpload") && (
                <Badge
                  variant="outline"
                  className="text-[10px] text-amber-700 bg-amber-50 border-amber-200 gap-1"
                >
                  <Lock className="h-2.5 w-2.5" />
                  {lang === "ar" ? "رفع الملفات مقفل من الإدارة" : t("locked_by_admin")}
                </Badge>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("passport_file")}</Label>
                <FileUpload
                  kind="passport"
                  value={profile?.passport_file_id || null}
                  onChange={(id: string | null) => {
                    if (canEditField("allowDocumentsUpload")) patchFile("passport_file_id", id);
                    else
                      toast.error(
                        lang === "ar"
                          ? "رفع الوثائق مغلق حالياً من قبل الإدارة"
                          : t("locked_by_admin"),
                      );
                  }}
                  label={t("upload_passport_now")}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {residencyType === "STUDENT_VISA"
                    ? lang === "ar"
                      ? "صورة فيزا الطالب"
                      : "Student Visa Scan"
                    : t("iqomah_file")}
                </Label>
                <FileUpload
                  kind="iqomah"
                  value={profile?.residency_file_id || profile?.iqomah_file_id || null}
                  onChange={(id: string | null) => {
                    if (canEditField("allowDocumentsUpload")) patchFile("iqomah_file_id", id);
                    else
                      toast.error(
                        lang === "ar"
                          ? "رفع الوثائق مغلق حالياً من قبل الإدارة"
                          : t("locked_by_admin"),
                      );
                  }}
                  label={t("upload_iqomah_now")}
                />
              </div>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
