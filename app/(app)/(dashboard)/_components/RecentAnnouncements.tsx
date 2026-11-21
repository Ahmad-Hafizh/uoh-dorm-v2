"use client";

import { Card } from "@/components/ui/card";
import { Megaphone, User } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCountryLabel } from "@/constants/countries";
import { DashboardData } from "../_lib/studentDashboard";
import { StudentDashboardState } from "../_lib/useStudentDashboard";
import { Row } from "./Row";
import { AnnouncementItem } from "./AnnouncementItem";

export function RecentAnnouncements({
  state,
  profile,
  data,
}: {
  state: StudentDashboardState;
  profile: {
    full_name: string;
    nationality: string;
    building: string;
    room_number: string;
    program: string;
    academic_year: string;
    passport_number: string;
    iqomah_number: string;
    iqomah_expiry: string;
    passport_file_id: string | null;
    iqomah_file_id: string | null;
  } | null;
  data: DashboardData;
}) {
  const { t, lang, handleAcknowledge, acknowledgingId } = state;
  return (
    <div className="space-y-6">
      {/* Recent Announcements */}
      <Card className="p-5 sm:p-6 border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-primary" />
            <h3 className="text-base sm:text-lg font-semibold text-slate-900">
              {t("recent_announcements")}
            </h3>
          </div>
          <Link href="/announcements">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-primary hover:text-primary/80 px-2"
            >
              {lang === "ar" ? `← ${t("view_all_documents")}` : `${t("view_all_documents")} →`}
            </Button>
          </Link>
        </div>
        <div className="space-y-3">
          {data.recent_announcements.length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-4">{t("no_data")}</div>
          )}
          {data.recent_announcements.slice(0, 3).map((a) => (
            <AnnouncementItem
              key={a.id}
              a={a}
              onAcknowledge={handleAcknowledge}
              isAcknowledging={acknowledgingId === a.id}
            />
          ))}
        </div>
      </Card>

      {/* Profile Summary Card */}
      {profile && (
        <Card className="p-5 sm:p-6 border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <h3 className="text-base font-semibold text-slate-900">{t("profile")}</h3>
            </div>
            <Link href="/profile">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-primary hover:text-primary/80 px-2"
              >
                {t("edit")} →
              </Button>
            </Link>
          </div>
          <div className="space-y-2.5 text-xs sm:text-sm">
            <Row label={t("full_name")} value={profile.full_name} />
            <Row label={t("nationality")} value={getCountryLabel(profile.nationality, lang)} />
            <Row label={t("building")} value={profile.building} />
            <Row label={t("room")} value={profile.room_number} />
            <Row label={t("program")} value={profile.program} />
            <Row label={t("academic_year")} value={profile.academic_year} />
            <Row label={t("passport")} value={profile.passport_number} />
            <Row label={t("iqomah_number")} value={profile.iqomah_number} />
          </div>
        </Card>
      )}
    </div>
  );
}
