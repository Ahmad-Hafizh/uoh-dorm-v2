"use client";

import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle2, XCircle, Download, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function DocumentUpdatesList({ state }: { state: StudentDashboardState }) {
  const { visibleDocUpdates, handleDismiss, t, lang } = state;
  return (
    <>
      {visibleDocUpdates.map((doc) => {
        const normStatus = (doc.status || "").toLowerCase();
        let tone = {
          bg: "bg-slate-50",
          border: "border-slate-200",
          text: "text-slate-900",
          sub: "text-slate-700",
          icon: Clock,
          iconColor: "text-slate-500",
          badgeClass: "bg-slate-100 text-slate-800",
        };

        if (normStatus === "completed") {
          tone = {
            bg: "bg-emerald-50/90",
            border: "border-emerald-200",
            text: "text-emerald-950",
            sub: "text-emerald-800",
            icon: CheckCircle2,
            iconColor: "text-emerald-600",
            badgeClass: "bg-emerald-100 text-emerald-800",
          };
        } else if (normStatus === "approved") {
          tone = {
            bg: "bg-blue-50/90",
            border: "border-blue-200",
            text: "text-blue-950",
            sub: "text-blue-800",
            icon: CheckCircle2,
            iconColor: "text-blue-600",
            badgeClass: "bg-blue-100 text-blue-800",
          };
        } else if (normStatus === "in_progress") {
          tone = {
            bg: "bg-sky-50/90",
            border: "border-sky-200",
            text: "text-sky-950",
            sub: "text-sky-800",
            icon: Clock,
            iconColor: "text-sky-600",
            badgeClass: "bg-sky-100 text-sky-800",
          };
        } else if (normStatus === "rejected") {
          tone = {
            bg: "bg-rose-50/90",
            border: "border-rose-200",
            text: "text-rose-950",
            sub: "text-rose-800",
            icon: XCircle,
            iconColor: "text-rose-600",
            badgeClass: "bg-rose-100 text-rose-800",
          };
        }

        const Icon = tone.icon;
        return (
          <div
            key={doc.id}
            className={`relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border ${tone.border} ${tone.bg} p-3 sm:p-3.5 pe-9 shadow-sm transition-colors`}
            data-testid={`doc-update-card-${doc.id}`}
          >
            {/* Dismiss / Mark Read Button */}
            <button
              type="button"
              onClick={(e) => handleDismiss(doc.id, e)}
              className="absolute top-2.5 end-2.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-black/5 transition-colors"
              title={t("dismiss")}
              aria-label={t("dismiss")}
              data-testid={`dismiss-doc-${doc.id}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-start gap-2.5 min-w-0">
              <Icon className={`h-4 w-4 ${tone.iconColor} shrink-0 mt-0.5`} />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-xs font-bold ${tone.text}`}>{t(doc.request_type)}</span>
                  <Badge className={`${tone.badgeClass} text-[9px] px-1.5 py-0 h-4`}>
                    {t(doc.status)}
                  </Badge>
                  {doc.is_unread && (
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse"
                      title="Unread"
                    />
                  )}
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    {doc.updated_at ? new Date(doc.updated_at).toLocaleDateString() : ""}
                  </span>
                </div>

                <p className={`text-xs ${tone.sub} leading-relaxed line-clamp-2`}>
                  {normStatus === "completed" &&
                  doc.request_type === "letter_of_enrollment" &&
                  doc.result_file_id
                    ? lang === "ar"
                      ? "تم اعتماد الخطاب وتوقيعه. يمكنك تحميل النسخة الإلكترونية (PDF) الآن."
                      : "Your letter of enrollment has been finalized. Download PDF now."
                    : normStatus === "completed" && doc.request_type === "iqomah_renewal"
                      ? lang === "ar"
                        ? "تم استكمال تجديد الإقامة. يرجى تحديث بيانات الإقامة في ملفك الشخصي."
                        : "Iqomah renewal completed. Please update your profile."
                      : normStatus === "completed"
                        ? lang === "ar"
                          ? "تم استكمال معالجة طلبك بنجاح."
                          : "Your document request has been completed successfully."
                        : normStatus === "in_progress"
                          ? lang === "ar"
                            ? "طلبك قيد المعالجة من قبل إدارة السكن والجوازات."
                            : "Your document request is currently being processed."
                          : normStatus === "rejected"
                            ? lang === "ar"
                              ? "تم رفض الطلب من قبل الإدارة."
                              : "Your document request has been rejected."
                            : lang === "ar"
                              ? "تم تحديث حالة طلبك من قبل الإدارة."
                              : "Your document request has been updated."}
                </p>

                {doc.admin_note && (
                  <div className="mt-1 text-[11px] italic bg-white/70 rounded px-2 py-0.5 border border-black/5 text-slate-800 line-clamp-1">
                    <span className="font-semibold not-italic text-slate-600">
                      {t("admin_note")}:{" "}
                    </span>
                    &ldquo;{doc.admin_note}&rdquo;
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              {normStatus === "completed" && doc.result_file_id && (
                <Button
                  size="sm"
                  variant="outline"
                  asChild
                  className="gap-1 h-7 text-xs bg-white text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border-emerald-300 font-medium px-2.5 shadow-xs"
                >
                  <a
                    href={fileDownloadUrl(doc.result_file_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                  >
                    <Download className="h-3 w-3 text-emerald-600" />
                    <span>{t("download_letter")}</span>
                  </a>
                </Button>
              )}
              {normStatus === "completed" && doc.request_type === "iqomah_renewal" && (
                <Link href="/profile">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs bg-white text-primary border-primary/30 px-2.5"
                  >
                    {t("update_profile_now")}
                  </Button>
                </Link>
              )}
              <Link href="/documents">
                <Button
                  size="sm"
                  variant="ghost"
                  className={`${tone.text} hover:bg-white/60 h-7 text-xs px-2`}
                >
                  {t("view")}
                </Button>
              </Link>
            </div>
          </div>
        );
      })}
    </>
  );
}
