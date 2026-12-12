"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Bus,
  Calendar,
  CalendarDays,
  Copy,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  ShieldAlert,
  StickyNote,
  UserCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatMinuteTo24h, type DailyScheduleSummary } from "@/lib/schedule/time";
import { DAY_LABEL_KEYS } from "../../schedule/_lib/utils";
import { useI18n } from "@/context/I18nContext";
import { getCountryLabel } from "@/constants/countries";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogSheetGrabber,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FileThumb } from "@/components/shared/FilePreview";
import { buildTelUrl, buildWhatsAppUrl, formatSaudiPhoneForWA } from "@/lib/phone";
import {
  getExpiryInfo,
  getExpiryTooltipText,
  resolveStudentResidencyType,
} from "../_lib/expiry";
import type { Student } from "../_lib/types";
import { StudentWhatsAppMenu } from "./StudentWhatsAppMenu";

function subscribeDesktop(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 640px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getIsDesktop() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(min-width: 640px)").matches;
}

function getServerIsDesktop() {
  return true;
}

interface StudentDrawerScheduleData {
  term: { id: string; code: string; nameEn: string; nameAr: string } | null;
  schedule: {
    id: string;
    needsTransport: boolean;
    totalCredits: number | null;
    entries: Array<{ id: string }>;
  } | null;
  dailySummaries: DailyScheduleSummary[];
}

function StudentDrawerScheduleSection({
  studentId,
  open,
}: {
  studentId: string;
  open: boolean;
}) {
  const { t, lang } = useI18n();
  const [schedData, setSchedData] = useState<StudentDrawerScheduleData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !studentId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get<StudentDrawerScheduleData>(
          `/schedules/${encodeURIComponent(studentId)}`,
        );
        if (active) setSchedData(res.data);
      } catch {
        if (active) setSchedData(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, studentId]);

  const hasLongGapAny = (schedData?.dailySummaries ?? []).some((d) => d.hasLongGap);
  const termName = schedData?.term
    ? lang === "ar"
      ? schedData.term.nameAr
      : schedData.term.nameEn
    : null;

  return (
    <section
      className="rounded-2xl border border-border-subtle bg-white p-4 shadow-control space-y-3"
      data-testid="drawer-schedule-section"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-primary" />
          <span>{t("class_schedule")}</span>
        </h3>
        <Link
          href="/transport"
          className="inline-flex items-center gap-1 type-meta font-semibold text-primary hover:underline"
        >
          <span>{t("trans_open_hub")}</span>
          <ArrowRight className="h-3 w-3 rtl-flip" />
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-4 text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : !schedData?.term ? (
        <p className="type-meta text-slate-500">{t("sched_no_active_term_title")}</p>
      ) : !schedData.schedule || schedData.schedule.entries.length === 0 ? (
        <div className="flex items-center justify-between gap-2 type-meta">
          <span className="text-slate-500">{termName}</span>
          <StatusBadge tone="destructive" label={t("trans_status_missing")} dot />
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {termName && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 type-badge font-medium text-slate-700">
                {termName}
              </span>
            )}
            <StatusBadge
              tone={schedData.schedule.needsTransport ? "info" : "neutral"}
              label={
                schedData.schedule.needsTransport
                  ? t("sched_transport_on")
                  : t("sched_transport_off")
              }
              dot
            />
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 type-badge font-semibold text-primary tabular-nums">
              <Bus className="h-3 w-3" />
              {schedData.schedule.entries.length} {t("sched_sessions_unit")} ·{" "}
              {schedData.schedule.totalCredits ?? 0} {t("sched_credits_unit")}
            </span>
            {hasLongGapAny && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 type-badge font-semibold text-amber-800 border border-amber-200/80">
                <AlertTriangle className="h-3 w-3" />
                {t("trans_long_gap_short")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {schedData.dailySummaries.map((d) => (
              <div
                key={d.dayOfWeek}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-2 text-center"
              >
                <div className="text-[11px] font-semibold text-slate-500">
                  {t(DAY_LABEL_KEYS[d.dayOfWeek].short)}
                </div>
                {d.entryCount > 0 && d.earliestStartMinute != null && d.latestEndMinute != null ? (
                  <div
                    dir="ltr"
                    className="mt-0.5 text-[11px] font-bold text-slate-800 tabular-nums leading-tight"
                  >
                    <div>{formatMinuteTo24h(d.earliestStartMinute)}</div>
                    <div className="text-slate-400">{formatMinuteTo24h(d.latestEndMinute)}</div>
                  </div>
                ) : (
                  <div className="mt-1 text-[11px] text-slate-400">—</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

interface StudentQuickViewDrawerProps {
  student: Student | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  getProgramDisplay: (val?: string) => string;
  onEdit: (student: Student) => void;
  onCopyPhone: (phone: string) => void;
  isAdmin?: boolean;
  canManage?: boolean;
  canReadSensitive?: boolean;
  canViewSchedule?: boolean;
  onResetPassword?: (student: Student) => void;
}

export function StudentQuickViewDrawer({
  student,
  open,
  onOpenChange,
  getProgramDisplay,
  onEdit,
  onCopyPhone,
  isAdmin = false,
  canManage = true,
  canReadSensitive = true,
  canViewSchedule = true,
  onResetPassword,
}: StudentQuickViewDrawerProps) {
  const { t, lang, dir } = useI18n();
  const isRtl = dir === "rtl";
  const isDesktop = useSyncExternalStore(subscribeDesktop, getIsDesktop, getServerIsDesktop);

  if (!student) return null;

  const primaryName =
    lang === "ar"
      ? student.arabicName || student.full_name || student.englishName || "—"
      : student.englishName || student.full_name || student.arabicName || "—";
  const secondaryName =
    lang === "ar"
      ? student.englishName && student.englishName !== primaryName
        ? student.englishName
        : ""
      : student.arabicName && student.arabicName !== primaryName
        ? student.arabicName
        : "";

  const isInside = (student.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
  const isOnLeave = student.academicStatus === "ON_LEAVE";

  const waPhone = formatSaudiPhoneForWA(student.phone);
  const directWaUrl = buildWhatsAppUrl(student.phone);
  const telUrl = buildTelUrl(student.phone);

  const residencyType = resolveStudentResidencyType(student);
  const residencyNumber =
    student.residency_number ||
    (student as unknown as { iqomah_number?: string }).iqomah_number ||
    "—";
  const residencyExpiryInfo = getExpiryInfo(
    student.residency_expiry ||
      (student as unknown as { iqomah_expiry?: string }).iqomah_expiry,
  );
  const passportExpiryInfo = getExpiryInfo(student.passport_expiry);

  const residencyTooltip = getExpiryTooltipText(residencyExpiryInfo, t);
  const passportTooltip = getExpiryTooltipText(passportExpiryInfo, t);
  const arrivalDateStr = student.arrivalDate ? String(student.arrivalDate).split("T")[0] : "";

  const passportTone =
    passportExpiryInfo.level === "expired" || passportExpiryInfo.level === "critical"
      ? "destructive"
      : passportExpiryInfo.level === "warning"
        ? "warning"
        : "neutral";
  const residencyTone =
    residencyExpiryInfo.level === "expired" || residencyExpiryInfo.level === "critical"
      ? "destructive"
      : residencyExpiryInfo.level === "warning"
        ? "warning"
        : "neutral";

  const headerMeta = (
    <>
      {student.universityId && (
        <div className="type-meta font-mono text-primary font-semibold flex items-center gap-1.5 pt-0.5">
          <span className="text-slate-500 font-sans font-normal">{t("university_id")}:</span>
          <span dir="ltr" className="inline-block tabular-nums">
            {student.universityId}
          </span>
        </div>
      )}

      {/* Status & Residence Pill Badges */}
      <div className="flex flex-wrap items-center gap-1.5 pt-2">
        <StatusBadge
          status={isOnLeave ? "on_leave" : "active"}
          label={isOnLeave ? t("status_on_leave") : t("status_active")}
          dot
        />

        <StatusBadge
          status={isInside ? "inside_sakan" : "outside_sakan"}
          tone={isInside ? "info" : "neutral"}
          label={
            isInside && student.room_number
              ? `${t("inside_sakan")} · ${t("room")} ${student.room_number}`
              : isInside
                ? t("inside_sakan")
                : t("outside_sakan")
          }
          dot
        />

        {student.isStaffAssistant &&
          (isAdmin ? (
            <Link
              href="/staff"
              title={student.staffTitle || t("staff_assistant_badge")}
              className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 type-badge font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
            >
              <UserCheck className="h-3 w-3 shrink-0" />
              <span>{student.staffTitle || t("staff_assistant_badge")}</span>
            </Link>
          ) : (
            <span
              title={student.staffTitle || t("staff_assistant_badge")}
              className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 type-badge font-semibold text-teal-800"
            >
              <UserCheck className="h-3 w-3 shrink-0" />
              <span>{student.staffTitle || t("staff_assistant_badge")}</span>
            </span>
          ))}
      </div>
    </>
  );

  const scrollableBody = (
    <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 sm:py-5 space-y-4 text-start bg-slate-50/40">
      {/* Quick Contact Bar */}
      <section className="rounded-2xl border border-border-subtle bg-white p-4 shadow-control space-y-3">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5 text-emerald-600" />
          <span>{t("quick_contact")}</span>
        </h3>

        <div className="grid gap-2 type-meta">
          <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 opacity-70" />
              <span>{t("phone")}</span>
            </span>
            <span
              dir="ltr"
              className="font-mono tabular-nums font-medium text-slate-900 inline-block"
            >
              {student.phone || "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1">
            <span className="text-slate-500 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 opacity-70" />
              <span>{t("email")}</span>
            </span>
            <span
              dir="ltr"
              className="font-mono text-slate-800 truncate max-w-[220px] inline-block"
            >
              {student.email || t("no_email")}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {waPhone && directWaUrl ? (
            <>
              <Button
                size="sm"
                variant="pillPrimary"
                asChild
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-none gap-1.5 flex-1 min-w-[115px]"
                data-testid="drawer-wa-direct"
              >
                <a href={directWaUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{t("send_whatsapp")}</span>
                </a>
              </Button>

              <StudentWhatsAppMenu student={student} mode="drawer" />

              {telUrl && (
                <Button
                  size="sm"
                  variant="pillSecondary"
                  asChild
                  className="gap-1.5"
                  data-testid="drawer-call-btn"
                >
                  <a href={telUrl}>
                    <Phone className="h-3.5 w-3.5" />
                    <span>{t("call_phone")}</span>
                  </a>
                </Button>
              )}

              <Button
                size="sm"
                variant="pillSecondary"
                onClick={() => onCopyPhone(student.phone)}
                className="gap-1.5"
                data-testid="drawer-copy-phone-btn"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t("copy_phone")}</span>
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="pillSecondary"
              disabled
              className="gap-1.5"
              title={t("no_phone_number")}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{t("no_phone_number")}</span>
            </Button>
          )}
        </div>
      </section>

      {/* Academic & Residence Details */}
      <section className="rounded-2xl border border-border-subtle bg-white p-4 shadow-control space-y-3">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 text-primary" />
          <span>
            {t("academic_info")} &amp; {t("residence_info")}
          </span>
        </h3>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 type-meta">
          <div>
            <dt className="text-slate-500 flex items-center gap-1">
              <Globe className="h-3 w-3 opacity-70" />
              <span>{t("nationality")}</span>
            </dt>
            <dd className="type-body font-medium text-slate-900 mt-0.5">
              {getCountryLabel(student.nationality, lang) || "—"}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500 flex items-center gap-1">
              <Calendar className="h-3 w-3 opacity-70" />
              <span>{t("academic_year")}</span>
            </dt>
            <dd className="type-body font-medium text-slate-900 mt-0.5">
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {student.academicYear || student.academic_year || "—"}
              </span>
            </dd>
          </div>

          <div className="col-span-2">
            <dt className="text-slate-500 flex items-center gap-1">
              <GraduationCap className="h-3 w-3 opacity-70" />
              <span>{t("program_study")}</span>
            </dt>
            <dd className="type-body font-medium text-slate-900 mt-0.5">
              {getProgramDisplay(student.programStudy || student.program)}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500 flex items-center gap-1">
              {isInside ? (
                <Building2 className="h-3 w-3 opacity-70" />
              ) : (
                <MapPin className="h-3 w-3 opacity-70" />
              )}
              <span>{isInside ? t("room_number") : t("residence_address")}</span>
            </dt>
            <dd className="type-body font-medium text-slate-900 mt-0.5">
              {isInside ? (
                student.room_number ? (
                  <span dir="ltr" className="inline-block font-mono tabular-nums">
                    {student.building
                      ? `${student.building}-${student.room_number}`
                      : student.room_number}
                  </span>
                ) : (
                  "—"
                )
              ) : (
                student.address || "—"
              )}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500 flex items-center gap-1">
              <Calendar className="h-3 w-3 opacity-70" />
              <span>{t("arrival_date")}</span>
            </dt>
            <dd className="type-body font-medium text-slate-900 mt-0.5">
              {arrivalDateStr ? (
                <span dir="ltr" className="inline-block font-mono tabular-nums">
                  {arrivalDateStr}
                </span>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>

        {canReadSensitive && student.adminNotes && (
          <div className="pt-2 border-t border-slate-100 type-meta">
            <div className="text-slate-500 flex items-center gap-1 mb-1">
              <StickyNote className="h-3 w-3 opacity-70" />
              <span>{t("admin_notes")}</span>
            </div>
            <p className="text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100 whitespace-pre-wrap">
              {student.adminNotes}
            </p>
          </div>
        )}
      </section>

      {/* Identity & Documents */}
      {canReadSensitive && (
        <section className="rounded-2xl border border-border-subtle bg-white p-4 shadow-control space-y-3.5">
        <h3 className="type-label font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <CreditCard className="h-3.5 w-3.5 text-primary" />
          <span>{t("identity_and_documents")}</span>
        </h3>

        {/* Passport Box */}
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="type-label font-semibold text-slate-800 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-500" />
              <span>{t("passport_document")}</span>
            </span>
            {passportExpiryInfo.dateStr ? (
              <div className="flex items-center gap-1.5">
                <span dir="ltr" className="inline-flex">
                  <StatusBadge
                    tone={passportTone}
                    label={passportExpiryInfo.dateStr}
                    className="font-mono tabular-nums"
                  />
                </span>
                {(passportExpiryInfo.level === "expired" ||
                  passportExpiryInfo.level === "critical" ||
                  passportExpiryInfo.level === "warning") &&
                  passportTooltip && (
                    <span
                      className={`type-badge font-medium tabular-nums ${
                        passportExpiryInfo.level === "warning"
                          ? "text-amber-700"
                          : "text-rose-600"
                      }`}
                    >
                      ({passportTooltip})
                    </span>
                  )}
              </div>
            ) : (
              <span className="type-meta text-slate-400">—</span>
            )}
          </div>
          <div className="flex items-center justify-between type-meta">
            <span className="text-slate-500">{t("col_passport_no")}</span>
            <span dir="ltr" className="font-mono tabular-nums font-medium text-slate-900">
              {student.passport_number || "—"}
            </span>
          </div>
        </div>

        {/* Residency / Iqomah / Visa Box */}
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-primary" />
              <span className="type-label font-semibold text-slate-800">
                {t("residency_document")}
              </span>
              <StatusBadge
                tone={residencyType === "STUDENT_VISA" ? "success" : "info"}
                label={
                  residencyType === "STUDENT_VISA"
                    ? t("residency_student_visa")
                    : t("residency_iqomah")
                }
              />
            </div>

            {residencyExpiryInfo.dateStr ? (
              <div className="flex items-center gap-1.5">
                <span dir="ltr" className="inline-flex">
                  <StatusBadge
                    tone={residencyTone}
                    label={residencyExpiryInfo.dateStr}
                    className="font-mono tabular-nums"
                  />
                </span>
                {(residencyExpiryInfo.level === "expired" ||
                  residencyExpiryInfo.level === "critical" ||
                  residencyExpiryInfo.level === "warning") &&
                  residencyTooltip && (
                    <span
                      className={`type-badge font-medium tabular-nums ${
                        residencyExpiryInfo.level === "warning"
                          ? "text-amber-700"
                          : "text-rose-600"
                      }`}
                    >
                      ({residencyTooltip})
                    </span>
                  )}
              </div>
            ) : (
              <span className="type-meta text-slate-400">—</span>
            )}
          </div>

          <div className="flex items-center justify-between type-meta">
            <span className="text-slate-500">{t("residency_number_label")}</span>
            <span dir="ltr" className="font-mono tabular-nums font-medium text-slate-900">
              {residencyNumber}
            </span>
          </div>
        </div>

        {/* Uploaded Document Scans Preview */}
        <div className="pt-1 space-y-2">
          <div className="type-label font-medium text-slate-700">{t("uploaded_documents")}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border-subtle p-2.5 flex flex-col gap-1.5 bg-white">
              <span className="type-meta text-slate-500">{t("passport_file")}</span>
              {student.passport_file_id ? (
                <FileThumb
                  fileId={student.passport_file_id}
                  label={t("passport")}
                  testid={`drawer-passport-${student.id}`}
                />
              ) : (
                <StatusBadge
                  tone="destructive"
                  label={t("not_uploaded")}
                  className="w-fit"
                />
              )}
            </div>

            <div className="rounded-2xl border border-border-subtle p-2.5 flex flex-col gap-1.5 bg-white">
              <span className="type-meta text-slate-500">{t("residency_scan")}</span>
              {student.residency_file_id ? (
                <FileThumb
                  fileId={student.residency_file_id}
                  label={
                    residencyType === "STUDENT_VISA"
                      ? t("residency_student_visa")
                      : t("residency_iqomah")
                  }
                  testid={`drawer-residency-${student.id}`}
                />
              ) : (
                <StatusBadge
                  tone="destructive"
                  label={t("not_uploaded")}
                  className="w-fit"
                />
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Class Schedule & Transport Summary */}
      {canViewSchedule && <StudentDrawerScheduleSection studentId={student.id} open={open} />}
    </div>
  );

  const footerActions = (
    <div className="border-t border-border-subtle bg-white px-5 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
      {isAdmin && onResetPassword ? (
        <Button
          type="button"
          variant="pillSecondary"
          className="w-full sm:w-auto gap-1.5 border-amber-200 bg-white text-amber-700 hover:bg-amber-50 hover:text-amber-800"
          onClick={() => onResetPassword(student)}
          data-testid="drawer-reset-password-btn"
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>{t("reset_password")}</span>
        </Button>
      ) : (
        <div className="hidden sm:block" />
      )}
      {canManage && (
        <Button
          type="button"
          variant="pillPrimary"
          className="w-full sm:w-auto gap-1.5"
          onClick={() => {
            onOpenChange(false);
            onEdit(student);
          }}
          data-testid="drawer-edit-profile-btn"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{t("edit_profile")}</span>
        </Button>
      )}
    </div>
  );

  // Desktop (sm+): Elevated Side Drawer
  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={isRtl ? "left" : "right"}
          dir={dir}
          className="w-full sm:max-w-[480px] flex flex-col p-0 gap-0 overflow-hidden"
          data-testid="student-quick-view-drawer"
        >
          <div className="border-b border-border-subtle bg-slate-50/80 px-6 py-5 pe-12">
            <SheetHeader className="text-start space-y-1">
              <SheetTitle className="type-section-title font-bold text-slate-900 leading-snug text-start">
                {primaryName}
              </SheetTitle>
              {secondaryName ? (
                <SheetDescription className="type-body text-slate-600 text-start">
                  {secondaryName}
                </SheetDescription>
              ) : (
                <SheetDescription className="sr-only">{t("student_details")}</SheetDescription>
              )}
              {headerMeta}
            </SheetHeader>
          </div>

          {scrollableBody}

          <SheetFooter className="p-0 block">{footerActions}</SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  // Mobile (< sm): Swipe-Dismissible Bottom Sheet
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideGrabber
        className="p-0 gap-0 flex flex-col overflow-hidden max-h-[92dvh]"
        data-testid="student-quick-view-drawer"
      >
        <div className="border-b border-border-subtle bg-slate-50/80">
          <DialogSheetGrabber className="mt-0 pt-2.5 pb-1" />
          <div className="px-5 pb-4 pt-1 pe-12">
            <DialogHeader className="text-start space-y-1">
              <DialogTitle className="type-section-title font-bold text-slate-900 leading-snug text-start">
                {primaryName}
              </DialogTitle>
              {secondaryName ? (
                <DialogDescription className="type-body text-slate-600 text-start">
                  {secondaryName}
                </DialogDescription>
              ) : (
                <DialogDescription className="sr-only">{t("student_details")}</DialogDescription>
              )}
              {headerMeta}
            </DialogHeader>
          </div>
        </div>

        {scrollableBody}

        {footerActions}
      </DialogContent>
    </Dialog>
  );
}
