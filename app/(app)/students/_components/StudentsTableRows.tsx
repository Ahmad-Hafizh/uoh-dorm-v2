"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/context/I18nContext";
import { getCountryLabel } from "@/constants/countries";
import { buildTelUrl, buildWhatsAppUrl, formatSaudiPhoneForWA } from "@/lib/phone";
import {
  Clock,
  Copy,
  FileWarning,
  KeyRound,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  buildStudentWAMessage,
  getExpiryBadgeClasses,
  getExpiryInfo,
  getExpiryTooltipText,
  getStudentDisplayName,
  resolveStudentResidencyType,
} from "../_lib/expiry";
import { StudentsPageState } from "../_lib/useStudentsPage";
import { StudentStatusCell } from "./StudentStatusCell";

export function StudentsTableRows({ state }: { state: StudentsPageState }) {
  const { dir } = useI18n();
  const isRtl = dir === "rtl";
  const {
    sorted,
    lang,
    openResidenceModal,
    t,
    getProgramDisplay,
    openEdit,
    openResetPassword,
    isAdmin,
    canDelete,
    del,
    isAdminOrStaff,
    selectedIds,
    toggleSelectRow,
    setQuickViewStudentId,
    handleCopySinglePhone,
  } = state;

  return (
    <>
      {sorted.map((r) => {
        const arabicName = r.arabicName || r.full_name || "—";
        const englishName = r.englishName || "";
        const displayName = getStudentDisplayName(r, lang);
        const isInside = (r.residenceStatus || "INSIDE_SAKAN") === "INSIDE_SAKAN";
        const isOnLeave = r.academicStatus === "ON_LEAVE";
        const isSelected = selectedIds.has(r.id);
        const programText = getProgramDisplay(r.programStudy || r.program);
        const residenceTooltip = isInside
          ? r.room_number
            ? `${lang === "ar" ? "غرفة" : "Room"} ${r.room_number}`
            : lang === "ar"
              ? "تعديل حالة السكن"
              : t("change_residence_status")
          : r.address || (lang === "ar" ? "تعديل عنوان السكن" : t("change_residence_status"));

        const waPhone = formatSaudiPhoneForWA(r.phone);
        const directWaUrl = buildWhatsAppUrl(r.phone);
        const telUrl = buildTelUrl(r.phone);
        const missingAnyDoc = !r.passport_file_id || !r.residency_file_id;
        const residencyType = resolveStudentResidencyType(r);
        const residencyExpiryInfo = getExpiryInfo(r.residency_expiry || r.iqomah_expiry);
        const residencyExpiryTooltip = getExpiryTooltipText(residencyExpiryInfo, t);
        const hasExpiryAlert =
          residencyExpiryInfo.level === "expired" ||
          residencyExpiryInfo.level === "critical" ||
          residencyExpiryInfo.level === "warning";

        const waMissingDocsUrl = buildWhatsAppUrl(
          r.phone,
          buildStudentWAMessage(r, "missing_docs", lang),
        );
        const waResidencyExpiryUrl = buildWhatsAppUrl(
          r.phone,
          buildStudentWAMessage(r, "residency_expiry", lang),
        );
        const waOfficeVisitUrl = buildWhatsAppUrl(
          r.phone,
          buildStudentWAMessage(r, "office_visit", lang),
        );

        return (
          <tr
            key={r.id}
            className={`border-t border-slate-100 hover:bg-slate-50/60 transition-colors ${
              isSelected ? "bg-primary/[0.04]" : ""
            }`}
            data-testid={`student-row-${r.id}`}
          >
            {isAdminOrStaff && (
              <td className="w-10 px-3 py-3.5 text-center">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleSelectRow(r.id)}
                  aria-label={displayName}
                  data-testid={`select-student-${r.id}`}
                />
              </td>
            )}

            {/* 1. Student Id */}
            <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-800 tabular-nums text-[13px]">
              <span dir="ltr" className="inline-block font-mono">
                {r.universityId || "—"}
              </span>
            </td>

            {/* 2. Student (clickable -> Quick-View Drawer) */}
            <td className="px-4 py-3.5">
              <div className="leading-snug">
                <button
                  type="button"
                  onClick={() => setQuickViewStudentId(r.id)}
                  className="font-medium text-slate-900 hover:text-primary hover:underline cursor-pointer text-start text-[13px] transition-colors"
                  title={t("view_quick_details")}
                  data-testid={`quick-view-trigger-${r.id}`}
                >
                  {arabicName}
                </button>
                {englishName && englishName !== arabicName && (
                  <div className="text-xs text-slate-500 mt-0.5">{englishName}</div>
                )}
              </div>
            </td>

            {/* 3. Identity No. + Color-Coded Expiry Badge */}
            <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700 tabular-nums">
              <div className="text-xs leading-tight">
                <span dir="ltr" className="inline-block font-mono text-slate-800">
                  {r.residency_number || "—"}
                </span>
                {residencyExpiryInfo.dateStr && (
                  <div className="mt-0.5 flex items-center gap-1">
                    <Badge
                      variant="outline"
                      title={residencyExpiryTooltip ?? undefined}
                      className={`text-[10px] px-1.5 py-0 font-mono ${getExpiryBadgeClasses(
                        residencyExpiryInfo.level,
                      )}`}
                      data-testid={`residency-expiry-badge-${r.id}`}
                    >
                      <span dir="ltr" className="inline-block">
                        {residencyExpiryInfo.dateStr}
                      </span>
                    </Badge>
                    {hasExpiryAlert && residencyExpiryTooltip && (
                      <span
                        className={`text-[10px] font-medium ${
                          residencyExpiryInfo.level === "warning"
                            ? "text-amber-700"
                            : "text-red-600"
                        }`}
                      >
                        {residencyExpiryTooltip}
                      </span>
                    )}
                  </div>
                )}
                <span
                  className={`block text-[10px] font-medium mt-0.5 ${
                    residencyType === "STUDENT_VISA" ? "text-emerald-600" : "text-blue-600"
                  }`}
                >
                  {residencyType === "STUDENT_VISA"
                    ? t("residency_student_visa")
                    : t("residency_iqomah")}
                </span>
              </div>
            </td>

            {/* 4. Nationality */}
            <td className="px-4 py-3.5 whitespace-nowrap text-[13px] text-slate-700">
              {getCountryLabel(r.nationality, lang) || "—"}
            </td>

            {/* 5. Academic Status */}
            <StudentStatusCell state={state} isOnLeave={isOnLeave} r={r} />

            {/* 6. Residence Status */}
            <td className="px-4 py-3.5 whitespace-nowrap">
              <button
                type="button"
                onClick={() => openResidenceModal(r)}
                title={residenceTooltip}
                className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                {isInside ? (
                  <Badge
                    variant="outline"
                    className="border-blue-200 bg-blue-50/80 text-blue-600 hover:bg-blue-100/70 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    {lang === "ar" ? "داخل السكن" : "Inside dormitory"}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    {lang === "ar" ? "خارج السكن" : "Outside dormitory"}
                  </Badge>
                )}
              </button>
            </td>

            {/* 7. Program */}
            <td className="px-4 py-3.5 text-[13px] text-slate-700">
              <div className="truncate max-w-[160px]" title={programText}>
                {programText}
              </div>
            </td>

            {/* 8. Actions: Contact Menu + Edit + Delete */}
            <td className="px-4 py-3.5 whitespace-nowrap">
              <div className="flex items-center justify-end gap-1">
                {waPhone && directWaUrl ? (
                  <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                        title={t("contact_student")}
                        data-testid={`contact-${r.id}`}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-64">
                      <DropdownMenuLabel className="text-xs text-start py-1.5">
                        <div className="font-semibold text-slate-900 truncate">{displayName}</div>
                        <div
                          dir="ltr"
                          className="text-[11px] font-mono font-normal text-muted-foreground mt-0.5 inline-block"
                        >
                          {r.phone}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />

                      <DropdownMenuItem asChild className="cursor-pointer">
                        <a
                          href={directWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-xs font-medium text-emerald-700 focus:text-emerald-800"
                          data-testid={`wa-direct-${r.id}`}
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>{t("whatsapp_direct")}</span>
                        </a>
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-[11px] text-muted-foreground font-medium text-start py-1">
                        {t("quick_wa_templates")}
                      </DropdownMenuLabel>

                      {waMissingDocsUrl && (
                        <DropdownMenuItem asChild className="cursor-pointer">
                          <a
                            href={waMissingDocsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 text-xs w-full"
                            data-testid={`wa-tpl-missing-${r.id}`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <FileWarning
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  missingAnyDoc ? "text-red-600" : "text-amber-600"
                                }`}
                              />
                              <span className="truncate">{t("tpl_missing_docs")}</span>
                            </span>
                            {missingAnyDoc && (
                              <Badge className="bg-red-100 text-red-700 border border-red-200 hover:bg-red-100 text-[10px] px-1.5 py-0 h-4 shrink-0">
                                {t("missing_badge")}
                              </Badge>
                            )}
                          </a>
                        </DropdownMenuItem>
                      )}

                      {waResidencyExpiryUrl && (
                        <DropdownMenuItem asChild className="cursor-pointer">
                          <a
                            href={waResidencyExpiryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 text-xs w-full"
                            data-testid={`wa-tpl-expiry-${r.id}`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Clock
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  hasExpiryAlert ? "text-red-600" : "text-slate-500"
                                }`}
                              />
                              <span className="truncate">{t("tpl_residency_expiry")}</span>
                            </span>
                            {hasExpiryAlert && (
                              <Badge
                                className={`text-[10px] px-1.5 py-0 h-4 shrink-0 border ${getExpiryBadgeClasses(
                                  residencyExpiryInfo.level,
                                )}`}
                              >
                                {t("expiring_badge")}
                              </Badge>
                            )}
                          </a>
                        </DropdownMenuItem>
                      )}

                      {waOfficeVisitUrl && (
                        <DropdownMenuItem asChild className="cursor-pointer">
                          <a
                            href={waOfficeVisitUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-xs w-full"
                            data-testid={`wa-tpl-office-${r.id}`}
                          >
                            <UserCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>{t("tpl_office_visit")}</span>
                          </a>
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-[11px] text-muted-foreground font-medium text-start py-1">
                        {t("other_actions")}
                      </DropdownMenuLabel>

                      {telUrl && (
                        <DropdownMenuItem asChild className="cursor-pointer">
                          <a
                            href={telUrl}
                            className="flex items-center gap-2 text-xs w-full"
                            data-testid={`call-${r.id}`}
                          >
                            <Phone className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                            <span>{t("call_phone")}</span>
                          </a>
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuItem
                        onClick={() => handleCopySinglePhone(r.phone)}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                        data-testid={`copy-phone-${r.id}`}
                      >
                        <Copy className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                        <span>{t("copy_phone")}</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled
                    className="h-8 w-8 text-slate-300"
                    title={t("no_phone_number")}
                    data-testid={`contact-disabled-${r.id}`}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </Button>
                )}

                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-slate-600 hover:text-slate-900"
                  onClick={() => openEdit(r)}
                  data-testid={`edit-${r.id}`}
                  title={t("edit")}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                {isAdmin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                    onClick={() => openResetPassword(r)}
                    data-testid={`reset-password-${r.id}`}
                    title={t("reset_password")}
                    aria-label={t("reset_password")}
                  >
                    <KeyRound className="h-4 w-4" />
                  </Button>
                )}
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => del(r.id)}
                    data-testid={`del-${r.id}`}
                    title={t("delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </td>
          </tr>
        );
      })}
    </>
  );
}
