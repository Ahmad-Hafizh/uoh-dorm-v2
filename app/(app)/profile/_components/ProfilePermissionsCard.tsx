"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, Unlock, Loader2 } from "lucide-react";
import { ProfilePageState } from "../_lib/useProfilePage";
import { PermissionSection } from "./PermissionSection";
import { PermissionRow } from "./PermissionRow";

export function ProfilePermissionsCard({ state }: { state: ProfilePageState }) {
  const {
    isViewingStudent,
    isAdmin,
    lang,
    t,
    toggleAllPermissions,
    submitPermissions,
    permissionsForm,
    setPermissionsForm,
    savingPermissions,
  } = state;
  return (
    <>
      {!isViewingStudent && isAdmin && (
        <Card className="p-6 border-slate-200 space-y-5" data-testid="admin-permissions-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-slate-900 text-base">
                  {lang === "ar"
                    ? "إعدادات صلاحيات تعديل ملف الطالب"
                    : t("profile_edit_permissions")}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {lang === "ar"
                  ? "حدد الحقول والبيانات التي تسمح إدارة السكن للطلاب بتعديلها بأنفسهم عبر حساباتهم."
                  : t("profile_permissions_desc")}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => toggleAllPermissions(true)}
              >
                <Unlock className="h-3.5 w-3.5 me-1 text-emerald-600" />
                {lang === "ar" ? "تفعيل الكل" : t("enable_all")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => toggleAllPermissions(false)}
              >
                <Lock className="h-3.5 w-3.5 me-1 text-amber-600" />
                {lang === "ar" ? "تعطيل الكل" : t("disable_all")}
              </Button>
            </div>
          </div>

          <form onSubmit={submitPermissions} className="space-y-4">
            {/* Category 1: Personal Info */}
            <PermissionSection title={lang === "ar" ? "المعلومات الشخصية" : t("personal_info")}>
              <PermissionRow
                title={lang === "ar" ? "الاسم بالعربي" : t("arabic_name")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل اسمه بالعربية"
                    : "Allow student to edit Arabic name"
                }
                checked={permissionsForm.allowArabicName}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowArabicName: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "الاسم بالإنجليزية" : t("english_name")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل اسمه بالإنجليزية"
                    : "Allow student to edit English name"
                }
                checked={permissionsForm.allowEnglishName}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowEnglishName: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "رقم الهاتف" : t("phone")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتحديث رقم جواله للتواصل"
                    : "Allow student to update phone number"
                }
                checked={permissionsForm.allowPhone}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowPhone: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "الجنسية" : t("nationality")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل دولته / جنسيته"
                    : "Allow student to edit nationality"
                }
                checked={permissionsForm.allowNationality}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowNationality: v })}
              />
            </PermissionSection>

            {/* Category 2: Academic Info */}
            <PermissionSection title={lang === "ar" ? "المعلومات الأكاديمية" : t("academic_info")}>
              <PermissionRow
                title={lang === "ar" ? "الرقم الجامعي" : t("university_id")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل رقمه الجامعي (موصى بتعطيله)"
                    : "Allow student to edit University ID"
                }
                checked={permissionsForm.allowUniversityId}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowUniversityId: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "البرنامج الأكاديمي" : t("program")}
                description={
                  lang === "ar"
                    ? "السماح بتعديل الكلية أو التخصص"
                    : "Allow student to edit academic program"
                }
                checked={permissionsForm.allowProgramStudy}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowProgramStudy: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "السنة الدراسية" : t("academic_year")}
                description={
                  lang === "ar"
                    ? "السماح بتعديل العام الأكاديمي المقيد به"
                    : "Allow student to edit academic year"
                }
                checked={permissionsForm.allowAcademicYear}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowAcademicYear: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "تاريخ الوصول" : t("arrival_date")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتحديث تاريخ وصوله للمملكة"
                    : "Allow student to edit arrival date"
                }
                checked={permissionsForm.allowArrivalDate}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowArrivalDate: v })}
              />
            </PermissionSection>

            {/* Category 3: Residence Info */}
            <PermissionSection title={lang === "ar" ? "معلومات السكن" : t("residence_info")}>
              <PermissionRow
                title={lang === "ar" ? "حالة السكن (داخل / خارج)" : t("residence_status")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتغيير صفة سكنه بين داخلي وخارجي"
                    : "Allow student to toggle inside/outside dorm"
                }
                checked={permissionsForm.allowResidenceStatus}
                onChange={(v) =>
                  setPermissionsForm({ ...permissionsForm, allowResidenceStatus: v })
                }
              />
              <PermissionRow
                title={lang === "ar" ? "رقم الغرفة" : t("room_number")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتحديث رقم غرفته بالسكن"
                    : "Allow student to update room number"
                }
                checked={permissionsForm.allowRoomNumber}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowRoomNumber: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "عنوان السكن الخارجي" : t("residence_address")}
                description={
                  lang === "ar"
                    ? "السماح للطالب الساكن بالخارج بتحديث عنوان منزله"
                    : "Allow student to update outside address"
                }
                checked={permissionsForm.allowAddress}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowAddress: v })}
              />
            </PermissionSection>

            {/* Category 4: Documents & Identity */}
            <PermissionSection title={lang === "ar" ? "الوثائق والهوية" : t("documents_info")}>
              <PermissionRow
                title={lang === "ar" ? "بيانات الجواز (الرقم والانتهاء)" : t("passport")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل رقم جواز السفر وتاريخ صلاحيته"
                    : "Allow student to edit passport details"
                }
                checked={permissionsForm.allowPassportInfo}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowPassportInfo: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "بيانات الإقامة (الرقم والانتهاء)" : t("iqomah_number")}
                description={
                  lang === "ar"
                    ? "السماح للطالب بتعديل رقم الإقامة وتاريخ انتهائها"
                    : "Allow student to edit Iqamah details"
                }
                checked={permissionsForm.allowIqamahInfo}
                onChange={(v) => setPermissionsForm({ ...permissionsForm, allowIqamahInfo: v })}
              />
              <PermissionRow
                title={lang === "ar" ? "رفع واستبدال صور الوثائق" : t("attachments")}
                description={
                  lang === "ar"
                    ? "السماح للطالب برفع أو استبدال صور الجواز والإقامة"
                    : "Allow student to upload document scans"
                }
                checked={permissionsForm.allowDocumentsUpload}
                onChange={(v) =>
                  setPermissionsForm({ ...permissionsForm, allowDocumentsUpload: v })
                }
              />
            </PermissionSection>

            <div className="pt-2 flex justify-end">
              <Button type="submit" disabled={savingPermissions} data-testid="save-permissions-btn">
                {savingPermissions ? <Loader2 className="h-4 w-4 animate-spin" /> : lang === "ar" ? "حفظ التغييرات" : t("save_settings")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
