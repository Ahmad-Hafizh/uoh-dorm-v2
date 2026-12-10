"use client";

import {
  ChevronDown,
  Clock,
  Copy,
  FileWarning,
  MessageCircle,
  Phone,
  UserCheck,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { buildTelUrl, buildWhatsAppUrl, formatSaudiPhoneForWA } from "@/lib/phone";
import {
  buildStudentWAMessage,
  getExpiryInfo,
  getStudentDisplayName,
} from "../_lib/expiry";
import type { Student } from "../_lib/types";

interface StudentWhatsAppMenuProps {
  student: Student;
  mode: "row" | "drawer";
  onCopyPhone?: (phone?: string) => void;
}

/**
 * Shared WhatsApp contact & quick-template dropdown used by both the table row
 * actions and the student quick-view drawer.
 */
export function StudentWhatsAppMenu({
  student,
  mode,
  onCopyPhone,
}: StudentWhatsAppMenuProps) {
  const { t, lang, dir } = useI18n();
  const isRtl = dir === "rtl";

  const displayName = getStudentDisplayName(student, lang);
  const waPhone = formatSaudiPhoneForWA(student.phone);
  const directWaUrl = buildWhatsAppUrl(student.phone);
  const telUrl = buildTelUrl(student.phone);

  if (!waPhone || !directWaUrl) {
    if (mode === "drawer") return null;
    return (
      <Button
        size="icon"
        variant="ghost"
        disabled
        className="h-8 w-8 rounded-full border border-slate-100 bg-slate-50 text-slate-300"
        title={t("no_phone_number")}
        aria-label={t("no_phone_number")}
        data-testid={`contact-disabled-${student.id}`}
      >
        <MessageCircle className="h-3.5 w-3.5" />
      </Button>
    );
  }

  const missingAnyDoc = !student.passport_file_id || !student.residency_file_id;
  const residencyExpiryInfo = getExpiryInfo(student.residency_expiry || student.iqomah_expiry);
  const hasExpiryAlert =
    residencyExpiryInfo.level === "expired" ||
    residencyExpiryInfo.level === "critical" ||
    residencyExpiryInfo.level === "warning";
  const expiryTone = residencyExpiryInfo.level === "warning" ? "warning" : "destructive";

  const waMissingDocsUrl = buildWhatsAppUrl(
    student.phone,
    buildStudentWAMessage(student, "missing_docs", lang),
  );
  const waResidencyExpiryUrl = buildWhatsAppUrl(
    student.phone,
    buildStudentWAMessage(student, "residency_expiry", lang),
  );
  const waOfficeVisitUrl = buildWhatsAppUrl(
    student.phone,
    buildStudentWAMessage(student, "office_visit", lang),
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {mode === "row" ? (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-full border border-emerald-200/80 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
            title={t("contact_student")}
            aria-label={t("contact_student")}
            data-testid={`contact-${student.id}`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            size="sm"
            variant="pillSecondary"
            className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 gap-1"
            title={t("quick_wa_templates")}
            aria-label={t("quick_wa_templates")}
            data-testid="drawer-wa-templates-btn"
          >
            <span>{t("quick_wa_templates")}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align={isRtl ? "start" : "end"} className="w-64">
        {mode === "row" && (
          <>
            <DropdownMenuLabel className="text-xs text-start py-1.5">
              <div className="font-semibold text-slate-900 truncate">{displayName}</div>
              <div
                dir="ltr"
                className="text-[11px] font-mono tabular-nums font-normal text-slate-500 mt-0.5 inline-block"
              >
                {student.phone}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <DropdownMenuItem asChild className="cursor-pointer">
              <a
                href={directWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-emerald-700 focus:text-emerald-800"
                data-testid={`wa-direct-${student.id}`}
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{t("whatsapp_direct")}</span>
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuLabel className="text-[11px] text-slate-500 font-medium text-start py-1">
          {t("quick_wa_templates")}
        </DropdownMenuLabel>
        {mode === "drawer" && <DropdownMenuSeparator />}

        {waMissingDocsUrl && (
          <DropdownMenuItem asChild className="cursor-pointer">
            <a
              href={waMissingDocsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 text-xs w-full"
              data-testid={mode === "row" ? `wa-tpl-missing-${student.id}` : undefined}
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileWarning
                  className={`h-3.5 w-3.5 shrink-0 ${
                    missingAnyDoc ? "text-rose-600" : "text-amber-600"
                  }`}
                />
                <span className="truncate">{t("tpl_missing_docs")}</span>
              </span>
              {missingAnyDoc && (
                <StatusBadge
                  tone="destructive"
                  label={t("missing_badge")}
                  className="text-[10px] px-1.5 py-0"
                />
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
              data-testid={mode === "row" ? `wa-tpl-expiry-${student.id}` : undefined}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Clock
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hasExpiryAlert ? "text-rose-600" : "text-slate-500"
                  }`}
                />
                <span className="truncate">{t("tpl_residency_expiry")}</span>
              </span>
              {hasExpiryAlert && (
                <StatusBadge
                  tone={expiryTone}
                  label={t("expiring_badge")}
                  className="text-[10px] px-1.5 py-0"
                />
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
              data-testid={mode === "row" ? `wa-tpl-office-${student.id}` : undefined}
            >
              <UserCheck className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{t("tpl_office_visit")}</span>
            </a>
          </DropdownMenuItem>
        )}

        {mode === "row" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] text-slate-500 font-medium text-start py-1">
              {t("other_actions")}
            </DropdownMenuLabel>

            {telUrl && (
              <DropdownMenuItem asChild className="cursor-pointer">
                <a
                  href={telUrl}
                  className="flex items-center gap-2 text-xs w-full"
                  data-testid={`call-${student.id}`}
                >
                  <Phone className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  <span>{t("call_phone")}</span>
                </a>
              </DropdownMenuItem>
            )}

            {onCopyPhone && (
              <DropdownMenuItem
                onClick={() => onCopyPhone(student.phone)}
                className="flex items-center gap-2 text-xs cursor-pointer"
                data-testid={`copy-phone-${student.id}`}
              >
                <Copy className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                <span>{t("copy_phone")}</span>
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
