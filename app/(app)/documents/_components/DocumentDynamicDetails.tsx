"use client";

import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Banknote,
  BookOpen,
  Car,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Plane,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import {
  FINAL_EXIT_PLEDGE_TEXT_AR,
  flattenDynamicDataForExport,
  getServiceMeta,
  toCatalogServiceCode,
  type ServiceCategory,
} from "@/lib/documents/service-registry";
import { DocumentRequest, StudentProfile } from "../_lib/types";
import { AttachmentPill } from "./AttachmentPill";

const LTR_KEYS = new Set([
  "destination_airport_code",
  "departure_date",
  "return_date",
  "travel_date",
  "paid_amount",
  "paid_currency",
  "sar_amount",
  "iban",
  "current_expiry_date",
  "exit_date",
  "duration_days",
  "return_to_ksa_before",
  "resident_id_expiry",
  "pledge_accepted_at",
  "new_passport_number",
  "date_of_issue",
  "date_of_expiry",
]);

const CATEGORY_STYLE: Record<
  ServiceCategory,
  { wrap: string; header: string; cell: string; label: string; iconColor: string }
> = {
  TRAVEL: {
    wrap: "border-sky-200 bg-sky-50/50",
    header: "text-sky-900 border-sky-200",
    cell: "border-sky-100 bg-white/85",
    label: "text-sky-800",
    iconColor: "text-sky-700",
  },
  FINANCIAL: {
    wrap: "border-emerald-200 bg-emerald-50/50",
    header: "text-emerald-900 border-emerald-200",
    cell: "border-emerald-100 bg-white/85",
    label: "text-emerald-800",
    iconColor: "text-emerald-700",
  },
  IMMIGRATION: {
    wrap: "border-purple-200 bg-purple-50/50",
    header: "text-purple-900 border-purple-200",
    cell: "border-purple-100 bg-white/85",
    label: "text-purple-800",
    iconColor: "text-purple-700",
  },
  ACADEMIC: {
    wrap: "border-blue-200 bg-blue-50/50",
    header: "text-blue-900 border-blue-200",
    cell: "border-blue-100 bg-white/85",
    label: "text-blue-800",
    iconColor: "text-blue-700",
  },
  GENERAL: {
    wrap: "border-amber-200 bg-amber-50/50",
    header: "text-amber-900 border-amber-200",
    cell: "border-amber-100 bg-white/85",
    label: "text-amber-800",
    iconColor: "text-amber-700",
  },
};

function CategoryIcon({
  category,
  code,
  className,
}: {
  category: ServiceCategory;
  code: string;
  className?: string;
}) {
  if (code === "CAR_PURCHASE_LETTER") return <Car className={className} />;
  if (code === "PASSPORT") return <CreditCard className={className} />;
  switch (category) {
    case "TRAVEL":
      return <Plane className={className} />;
    case "FINANCIAL":
      return <Banknote className={className} />;
    case "IMMIGRATION":
      return <ShieldCheck className={className} />;
    case "ACADEMIC":
      return <BookOpen className={className} />;
    default:
      return <FileText className={className} />;
  }
}

interface DynamicFileEntry {
  key: string;
  label: string;
  fileId: string;
}

function collectDynamicFiles(
  dyn: Record<string, unknown>,
  t: (k: string) => string,
): DynamicFileEntry[] {
  const entries: DynamicFileEntry[] = [];
  const seen = new Set<string>();

  const pushFile = (key: string, label: string, raw: unknown) => {
    if (typeof raw !== "string" || !raw.trim()) return;
    const id = raw.trim();
    if (seen.has(id)) return;
    seen.add(id);
    entries.push({ key, label, fileId: id });
  };

  pushFile("ticket_file_id", t("doc_ticket_invoice_file"), dyn.ticket_file_id);
  pushFile(
    "graduation_certificate_file_id",
    t("doc_graduation_cert_file"),
    dyn.graduation_certificate_file_id,
  );
  pushFile("iban_file_id", t("doc_iban_letter_label"), dyn.iban_file_id);
  pushFile(
    "international_license_file_id",
    t("doc_international_license_file"),
    dyn.international_license_file_id,
  );
  pushFile(
    "passport_file",
    t("doc_new_passport_scan"),
    dyn.passport_file_id || dyn.passport_file,
  );

  if (Array.isArray(dyn.educational_visa_file_ids)) {
    dyn.educational_visa_file_ids.forEach((fid, idx) => {
      pushFile(
        `educational_visa_${idx}`,
        dyn.educational_visa_file_ids &&
          Array.isArray(dyn.educational_visa_file_ids) &&
          dyn.educational_visa_file_ids.length > 1
          ? `${t("doc_educational_visa_files")} #${idx + 1}`
          : t("doc_educational_visa_files"),
        fid,
      );
    });
  }

  return entries;
}

function formatDateTimeLtr(iso: string, locale: "en" | "ar"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Unified 19-Service Dynamic Data Renderer.
 * Handles all MS Form payloads + legacy v1 fields in both Staff Review Modal and A4 Printable Dossier.
 */
export function DocumentDynamicDetails({
  doc,
  student,
  variant = "modal",
}: {
  doc: DocumentRequest;
  student?: StudentProfile | null;
  variant?: "modal" | "print";
}) {
  const { t, lang } = useI18n();
  const locale: "en" | "ar" = lang === "ar" ? "ar" : "en";
  const canonical = toCatalogServiceCode(doc.documentType?.code || doc.request_type);
  const meta = getServiceMeta(canonical);
  const category = ((doc.documentType?.category || meta?.category || "GENERAL") as ServiceCategory);
  const dyn =
    doc.dynamic_data && typeof doc.dynamic_data === "object" && !Array.isArray(doc.dynamic_data)
      ? (doc.dynamic_data as Record<string, unknown>)
      : null;

  const serviceTitle =
    locale === "ar"
      ? doc.documentType?.nameAr || doc.documentType?.nameEn || t(doc.request_type)
      : doc.documentType?.nameEn || t(doc.request_type);

  // Build ordered key/value rows via the shared service-registry flattener
  const rawEntries = flattenDynamicDataForExport(canonical, dyn, locale);

  // Filter redundant/internal fields and enrich Exit/Re-entry resident expiry fallback
  const entries = rawEntries.filter((e) => {
    if (canonical === "FINAL_EXIT_VISA" && e.key === "pledge_text_ar") return false;
    if (canonical === "LETTER_OF_ENROLLMENT" && e.key === "addressed_to_other") {
      return String(dyn?.addressed_to ?? "").toLowerCase() === "other";
    }
    if (canonical === "EXTERNAL_UNIVERSITY_TRANSFER" && e.key === "target_university_other") {
      return String(dyn?.target_university ?? "").toUpperCase() === "OTHER";
    }
    return true;
  });

  if (
    canonical === "EXIT_REENTRY_VISA" &&
    !entries.some((e) => e.key === "resident_id_expiry")
  ) {
    const fallbackExpiry =
      doc.studentSnapshot?.residencyExpiresAt ||
      student?.residency_expiry ||
      student?.residencyExpiry;
    if (fallbackExpiry) {
      entries.push({
        key: "resident_id_expiry",
        label: t("current_residency_expiry"),
        value: String(fallbackExpiry).slice(0, 10),
      });
    }
  }

  const dynamicFiles = dyn ? collectDynamicFiles(dyn, t) : [];
  const hasFlightRoute =
    (canonical === "RETURN_TICKET" || canonical === "ONE_WAY_TICKET") &&
    Boolean(dyn?.destination_airport_code || dyn?.destination);
  const hasFinalExitPledge = canonical === "FINAL_EXIT_VISA";
  const hasResultDownload =
    variant === "modal" && canonical === "LETTER_OF_ENROLLMENT" && Boolean(doc.result_file_id);
  const saveIbanChecked = Boolean(dyn?.save_iban_to_vault);

  const hasContent =
    entries.length > 0 ||
    dynamicFiles.length > 0 ||
    hasFinalExitPledge ||
    hasResultDownload ||
    (variant === "print" && Boolean(doc.notes?.trim()));

  if (!hasContent) return null;

  // ─── Print Variant (A4 Dossier Section Table) ────────────────────────────
  if (variant === "print") {
    const displayEntries = entries.map((e) => {
      if (e.key === "pledge_accepted_at") {
        return { ...e, value: formatDateTimeLtr(e.value, locale) };
      }
      return e;
    });

    // Group entries into pairs for a clean 4-column A4 table
    const pairs: Array<[typeof displayEntries[number], typeof displayEntries[number] | null]> = [];
    for (let i = 0; i < displayEntries.length; i += 2) {
      pairs.push([displayEntries[i], displayEntries[i + 1] ?? null]);
    }

    return (
      <div className="mb-6">
        <table className="w-full text-xs border border-slate-400 border-collapse">
          <thead>
            <tr>
              <th
                colSpan={4}
                className="text-start text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-1.5 border-b border-slate-400"
              >
                {t("dossier_section_request_details")} — {serviceTitle}
              </th>
            </tr>
          </thead>
          <tbody>
            {hasFlightRoute && (
              <tr className="border-b border-slate-300 bg-sky-50/40">
                <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
                  {t("route")}
                </td>
                <td colSpan={3} className="p-2">
                  <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono font-bold tabular-nums">
                    <span>{String(dyn?.origin || "Hail (HAS)")}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                    <span>
                      {String(dyn?.destination_airport_code || dyn?.destination || "—")}
                    </span>
                  </span>
                </td>
              </tr>
            )}

            {pairs.map(([left, right], idx) => (
              <tr key={idx} className="border-b border-slate-300">
                <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
                  {left.label}
                </td>
                <td
                  colSpan={right ? 1 : 3}
                  className={`p-2 ${right ? "w-1/4 border-e border-slate-300" : ""}`}
                >
                  {LTR_KEYS.has(left.key) ? (
                    <span dir="ltr" className="inline-block font-mono tabular-nums break-all">
                      {left.value}
                    </span>
                  ) : (
                    <span className="whitespace-pre-wrap break-words">{left.value}</span>
                  )}
                </td>
                {right && (
                  <>
                    <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
                      {right.label}
                    </td>
                    <td className="p-2 w-1/4">
                      {LTR_KEYS.has(right.key) ? (
                        <span dir="ltr" className="inline-block font-mono tabular-nums break-all">
                          {right.value}
                        </span>
                      ) : (
                        <span className="whitespace-pre-wrap break-words">{right.value}</span>
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}

            {doc.notes?.trim() && (
              <tr>
                <td className="p-2 bg-slate-50 font-semibold w-1/4 border-e border-slate-300">
                  {t("notes")}
                </td>
                <td colSpan={3} className="p-2 whitespace-pre-wrap break-words">
                  {doc.notes}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  // ─── Modal Variant (Staff Review Modal) ───────────────────────────────────
  const tone = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.GENERAL;

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${tone.wrap}`}
      data-testid="document-dynamic-details"
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 font-semibold text-xs border-b pb-2 ${tone.header}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CategoryIcon category={category} code={canonical} className={`h-4 w-4 shrink-0 ${tone.iconColor}`} />
          <span className="truncate">{serviceTitle}</span>
        </div>
        {saveIbanChecked && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            {t("doc_save_iban_vault_flag")}
          </span>
        )}
      </div>

      {/* Flight Route Pill Highlight */}
      {hasFlightRoute && (
        <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${tone.cell}`}>
          <span className={`text-[10px] uppercase font-bold ${tone.label}`}>{t("route")}</span>
          <span
            dir="ltr"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-slate-900 tabular-nums"
          >
            <span>{String(dyn?.origin || "Hail (HAS)")}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-sky-700" />
            <span>{String(dyn?.destination_airport_code || dyn?.destination || "—")}</span>
          </span>
        </div>
      )}

      {/* Official Arabic Ta'ahhud Highlight for Final Exit Visa */}
      {hasFinalExitPledge && (
        <div
          dir="rtl"
          className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 space-y-2 text-start"
          data-testid="final-exit-taahhud-preview"
        >
          <div className="text-xs font-bold text-amber-950 font-arabic">
            {t("doc_final_exit_pledge_heading")}
          </div>
          <p className="text-xs font-semibold leading-relaxed text-slate-900 font-arabic">
            {typeof dyn?.pledge_text_ar === "string" && dyn.pledge_text_ar.trim()
              ? dyn.pledge_text_ar
              : FINAL_EXIT_PLEDGE_TEXT_AR}
          </p>
          {typeof dyn?.pledge_accepted_at === "string" && dyn.pledge_accepted_at && (
            <div className="text-[11px] text-amber-900 flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-200/70">
              <span>{t("dossier_taahhud_accepted_at")}:</span>
              <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums">
                {formatDateTimeLtr(dyn.pledge_accepted_at, locale)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Structured Grid of All Dynamic Fields */}
      {entries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {entries
            .filter((e) => !(hasFinalExitPledge && e.key === "pledge_accepted_at"))
            .map((entry) => {
              const isLtr = LTR_KEYS.has(entry.key);
              const isLongText =
                entry.key === "reason" ||
                entry.key === "aid_reason" ||
                entry.key === "request_reason" ||
                entry.key === "petition_text" ||
                entry.key === "purpose" ||
                entry.key === "itinerary" ||
                entry.value.length > 55;
              const formattedVal =
                entry.key === "pledge_accepted_at"
                  ? formatDateTimeLtr(entry.value, locale)
                  : entry.value;

              return (
                <div
                  key={entry.key}
                  className={`rounded-xl border p-2.5 ${tone.cell} ${
                    isLongText ? "sm:col-span-2" : ""
                  }`}
                >
                  <span className={`text-[10px] uppercase font-bold block ${tone.label}`}>
                    {entry.label}
                  </span>
                  {isLtr ? (
                    <span
                      dir="ltr"
                      className="text-xs font-mono font-semibold text-slate-900 mt-0.5 inline-block tabular-nums break-all"
                    >
                      {formattedVal}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-900 mt-0.5 block whitespace-pre-wrap break-words">
                      {formattedVal}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {/* Labeled Dynamic File Attachments */}
      {dynamicFiles.length > 0 && (
        <div className="pt-2 border-t border-slate-200/70 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t("doc_submitted_attachments")}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {dynamicFiles.map((f) => (
              <div
                key={f.fileId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <span className="text-xs font-medium text-slate-700 truncate">{f.label}</span>
                <AttachmentPill fileId={f.fileId} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Finalized Letter PDF Quick Download (Letter of Enrollment) */}
      {hasResultDownload && doc.result_file_id && (
        <div className="pt-2.5 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{t("upload_result_file")}</span>
          </div>
          <Button
            size="sm"
            variant="pillSecondary"
            asChild
            className="gap-1.5 text-emerald-700 hover:text-emerald-800 bg-white border-emerald-300"
          >
            <a
              href={fileDownloadUrl(doc.result_file_id)}
              target="_blank"
              rel="noopener noreferrer"
              download
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t("download_letter")}</span>
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
