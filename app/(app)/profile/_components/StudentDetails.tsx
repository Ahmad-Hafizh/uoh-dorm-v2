"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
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
    isStaffOrAdmin,
    adminNotes,
  } = state;
  return (
    <>
      {isViewingStudent && (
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
      )}
    </>
  );
}
