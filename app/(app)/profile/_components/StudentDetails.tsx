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

  if (!isViewingStudent || !profile) return null;

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold tracking-tight text-slate-900">
          {t("student")} {t("profile")}
        </h2>
        <Button
          type="button"
          variant="pillSecondary"
          size="sm"
          onClick={openEditModal}
          className="gap-1.5"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{t("edit")}</span>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        {/* Arabic Name & English Name */}
        <Row label={t("arabic_name")} value={arabicName} />
        <Row label={t("english_name")} value={englishName} ltr />

        {/* University ID & Arrival Date */}
        <Row label={t("university_id")} value={String(universityId)} ltr />
        <Row label={t("arrival_date")} value={arrivalDate} ltr />

        {/* Academic info */}
        <Row label={t("program")} value={programStudy} />
        <Row label={t("academic_year")} value={academicYear} ltr />

        {/* Conditional Residence Status: Room Number or Residence Address */}
        {residenceStatus === "INSIDE_SAKAN" ? (
          <Row label={t("room_number")} value={roomNumber} ltr />
        ) : (
          <Row label={t("residence_address")} value={address} />
        )}

        {/* Nationality & Phone */}
        <Row
          label={t("nationality")}
          value={profile.nationality ? getCountryLabel(profile.nationality, lang) : "—"}
        />
        <Row label={t("phone")} value={profile.phone || "—"} ltr />

        {/* Role-Based Access: Render Admin Notes ONLY IF current session user has role === 'ADMIN' or role === 'STAFF' */}
        {isStaffOrAdmin && (
          <Row label={t("admin_notes")} value={adminNotes || "—"} className="sm:col-span-2" />
        )}
      </div>
    </Card>
  );
}
