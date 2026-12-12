"use client";

import Link from "next/link";
import { GraduationCap, KeyRound, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCountryLabel } from "@/constants/countries";
import { ProfilePageState } from "../_lib/useProfilePage";
import { Row } from "./Row";

export function StudentDetails({ state }: { state: ProfilePageState }) {
  const {
    isViewingStudent,
    isStudent,
    t,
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

  const nationalityLabel = profile.nationality
    ? getCountryLabel(profile.nationality, lang)
    : "—";
  const residenceStatusLabel =
    residenceStatus === "INSIDE_SAKAN" ? t("inside_sakan") : t("outside_sakan");

  return (
    <div className="space-y-5">
      {/* Card 1: Personal Information */}
      <section className="overflow-hidden rounded-card border border-border bg-white shadow-card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <User className="h-4 w-4" />
          </div>
          <h2 className="type-section-title font-bold tracking-tight text-slate-900">
            {t("personal_info")}
          </h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("arabic_name")} value={arabicName} />
          </div>
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("english_name")} value={englishName} ltr />
          </div>
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <Row label={t("nationality")} value={nationalityLabel} />
          </div>
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <Row label={t("phone")} value={profile.phone || "—"} ltr />
          </div>
        </div>
      </section>

      {/* Card 2: Academic & Housing */}
      <section className="overflow-hidden rounded-card border border-border bg-white shadow-card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <GraduationCap className="h-4 w-4" />
          </div>
          <h2 className="type-section-title font-bold tracking-tight text-slate-900">
            {t("profile_academic_housing")}
          </h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0">
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("university_id")} value={String(universityId)} ltr locked />
          </div>
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("program")} value={programStudy} />
          </div>
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("academic_year")} value={academicYear} ltr />
          </div>
          <div className="px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4">
            <Row label={t("arrival_date")} value={arrivalDate} ltr />
          </div>
          <div
            className={
              isStaffOrAdmin
                ? "px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4"
                : "px-4 py-3.5 sm:px-6 sm:py-4"
            }
          >
            <Row label={t("residence_status")} value={residenceStatusLabel} />
          </div>
          <div
            className={
              isStaffOrAdmin
                ? "px-4 py-3.5 sm:border-b sm:border-slate-100 sm:px-6 sm:py-4"
                : "px-4 py-3.5 sm:px-6 sm:py-4"
            }
          >
            {residenceStatus === "INSIDE_SAKAN" ? (
              <Row label={t("room_number")} value={roomNumber} ltr />
            ) : (
              <Row label={t("residence_address")} value={address} />
            )}
          </div>

          {/* Role-Based Access: Admin Notes visible ONLY to ADMIN / STAFF inspecting a student */}
          {isStaffOrAdmin && (
            <div className="px-4 py-3.5 sm:col-span-2 sm:px-6 sm:py-4">
              <Row label={t("admin_notes")} value={adminNotes || "—"} />
            </div>
          )}
        </div>
      </section>

      {/* Card 3: Password & Security Strip (Student's own profile only) */}
      {isStudent && (
        <section className="flex flex-col gap-3 rounded-card border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="type-body font-bold text-slate-900">
                {t("profile_security_title")}
              </h2>
              <p className="mt-0.5 type-meta text-slate-500">
                {t("profile_security_desc")}
              </p>
            </div>
          </div>

          <Button
            asChild
            variant="pillSecondary"
            className="w-full sm:w-auto shrink-0 gap-1.5"
            data-testid="student-change-password-btn"
          >
            <Link href="/change-password">
              <KeyRound className="h-3.5 w-3.5 text-slate-500 sm:hidden" />
              <span>{t("change_password")}</span>
            </Link>
          </Button>
        </section>
      )}
    </div>
  );
}
