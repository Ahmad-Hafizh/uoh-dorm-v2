"use client";

import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfilePageState } from "../_lib/useProfilePage";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = Array.from(parts[0])[0] ?? "";
  const last = Array.from(parts[parts.length - 1])[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function AccountCard({ state }: { state: ProfilePageState }) {
  const {
    displayName,
    secondaryDisplayName,
    displayEmail,
    isViewingStudent,
    profile,
    universityId,
    residenceStatus,
    roomNumber,
    programStudy,
    academicYear,
    openAccountModal,
    t,
  } = state;

  const housingSummary =
    residenceStatus === "INSIDE_SAKAN"
      ? roomNumber && roomNumber !== "—"
        ? `${t("room")} ${roomNumber} · ${t("inside_sakan")}`
        : t("inside_sakan")
      : t("outside_sakan");

  const mobileRoomSummary =
    residenceStatus === "INSIDE_SAKAN"
      ? roomNumber && roomNumber !== "—"
        ? `${t("room")} ${roomNumber}`
        : t("inside_sakan")
      : t("outside_sakan");

  const academicSummary =
    academicYear && academicYear !== "—"
      ? `${programStudy} · ${academicYear}`
      : programStudy;

  return (
    <div
      className="overflow-hidden rounded-card border border-border bg-white shadow-card"
      data-testid="account-card"
    >
      {/* Top Identity Row — clean & calm, zero role/status badges on personal accounts */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <div
            aria-hidden="true"
            className="grid h-14 w-14 sm:h-16 sm:w-16 shrink-0 place-items-center rounded-full border border-blue-200/80 bg-blue-50 text-lg sm:text-xl font-bold tracking-tight text-primary select-none"
          >
            {getInitials(displayName || "")}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              {displayName}
            </div>
            {secondaryDisplayName && (
              <div className="mt-0.5 truncate type-body font-medium text-slate-600">
                {secondaryDisplayName}
              </div>
            )}
            {displayEmail && (
              <div className="mt-0.5 truncate type-meta text-slate-500">
                <span dir="ltr" className="inline-block tabular-nums">
                  {displayEmail}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Admin / Staff quick password action */}
        {!isViewingStudent && (
          <Button
            type="button"
            variant="pillSecondary"
            onClick={openAccountModal}
            className="hidden sm:inline-flex gap-1.5 shrink-0"
            data-testid="account-change-password-btn"
          >
            <KeyRound className="h-3.5 w-3.5 text-slate-500" />
            <span>{t("change_password")}</span>
          </Button>
        )}
      </div>

      {/* Student 3-Column Quick Glance Strip */}
      {isViewingStudent && profile && (
        <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-200/80 border-t border-slate-100 bg-slate-50/70">
          <div className="min-w-0 px-3.5 py-3.5 sm:px-6 sm:py-4">
            <div className="truncate text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span className="sm:hidden">{t("profile_glance_id_short")}</span>
              <span className="hidden sm:inline">{t("university_id")}</span>
            </div>
            <div
              dir="ltr"
              className="mt-1 truncate text-start type-body font-bold tabular-nums text-slate-900"
            >
              {String(universityId || "—")}
            </div>
          </div>

          <div className="min-w-0 px-3.5 py-3.5 sm:px-6 sm:py-4">
            <div className="truncate text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span className="sm:hidden">{t("room")}</span>
              <span className="hidden sm:inline">{t("profile_glance_room_housing")}</span>
            </div>
            <div className="mt-1 truncate type-body font-bold tabular-nums text-slate-900">
              <span className="sm:hidden">{mobileRoomSummary}</span>
              <span className="hidden sm:inline">{housingSummary}</span>
            </div>
          </div>

          <div className="min-w-0 px-3.5 py-3.5 sm:px-6 sm:py-4">
            <div className="truncate text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span className="sm:hidden">{t("profile_glance_year_short")}</span>
              <span className="hidden sm:inline">{t("profile_glance_academic_program")}</span>
            </div>
            <div className="mt-1 truncate type-body font-bold tabular-nums text-slate-900">
              <span className="sm:hidden">{academicYear}</span>
              <span className="hidden sm:inline">{academicSummary}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
