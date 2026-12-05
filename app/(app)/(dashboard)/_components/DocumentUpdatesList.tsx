"use client";

import { CheckCircle2, Clock, Download, X, XCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { fileDownloadUrl } from "@/components/shared/FileUpload";
import { StudentDashboardState } from "../_lib/useStudentDashboard";

export function DocumentUpdatesList({ state }: { state: StudentDashboardState }) {
  const { visibleDocUpdates, handleDismiss, t } = state;

  return (
    <>
      {visibleDocUpdates.map((doc) => {
        const normStatus = (doc.status || "").toLowerCase();

        let iconMeta = {
          icon: Clock,
          iconWrap: "bg-slate-100 text-slate-600",
          surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
        };

        if (normStatus === "completed") {
          iconMeta = {
            icon: CheckCircle2,
            iconWrap: "bg-emerald-50 text-emerald-600",
            surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
          };
        } else if (normStatus === "approved") {
          iconMeta = {
            icon: CheckCircle2,
            iconWrap: "bg-blue-50 text-primary",
            surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
          };
        } else if (normStatus === "in_progress") {
          iconMeta = {
            icon: Clock,
            iconWrap: "bg-sky-50 text-sky-600",
            surface: "border-border-subtle bg-slate-50/50 hover:bg-white",
          };
        } else if (normStatus === "rejected") {
          iconMeta = {
            icon: XCircle,
            iconWrap: "bg-rose-100 text-rose-600",
            surface: "border-rose-200 bg-rose-50/50",
          };
        }

        const descriptionKey =
          normStatus === "completed" &&
          doc.request_type === "letter_of_enrollment" &&
          doc.result_file_id
            ? "doc_update_enrollment_ready"
            : normStatus === "completed" && doc.request_type === "iqomah_renewal"
              ? "doc_update_iqomah_completed"
              : normStatus === "completed"
                ? "doc_update_completed"
                : normStatus === "in_progress"
                  ? "doc_update_in_progress"
                  : normStatus === "rejected"
                    ? "doc_update_rejected"
                    : "doc_update_generic";

        const Icon = iconMeta.icon;

        return (
          <div
            key={doc.id}
            className={`relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-3.5 sm:p-4 pe-11 transition-colors ${iconMeta.surface}`}
            data-testid={`doc-update-card-${doc.id}`}
          >
            {/* Dismiss / Mark Read Button */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              shape="pill"
              onClick={(e) => handleDismiss(doc.id, e)}
              className="absolute top-2.5 end-2.5 h-8 w-8 sm:h-7 sm:w-7 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              title={t("dismiss")}
              aria-label={t("dismiss")}
              data-testid={`dismiss-doc-${doc.id}`}
            >
              <X className="h-3.5 w-3.5" />
            </Button>

            <div className="flex items-start gap-3 min-w-0">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${iconMeta.iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900">{t(doc.request_type)}</span>
                  <StatusBadge status={normStatus} />
                  {doc.is_unread && (
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse"
                      title={t("unread")}
                      aria-label={t("unread")}
                    />
                  )}
                  {doc.updated_at && (
                    <span dir="ltr" className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(doc.updated_at).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                  {t(descriptionKey)}
                </p>

                {doc.admin_note && (
                  <div className="mt-1 rounded-lg border border-border-subtle bg-white px-2.5 py-1 text-[11px] italic text-slate-700 line-clamp-1">
                    <span className="font-semibold not-italic text-slate-500">
                      {t("admin_note")}:{" "}
                    </span>
                    &ldquo;{doc.admin_note}&rdquo;
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
              {normStatus === "completed" && doc.result_file_id && (
                <Button
                  size="sm"
                  variant="pillSecondary"
                  asChild
                  className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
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
              )}
              {normStatus === "completed" && doc.request_type === "iqomah_renewal" && (
                <Button
                  asChild
                  size="sm"
                  variant="pillSecondary"
                  className="border-primary/30 text-primary hover:bg-blue-50"
                >
                  <Link href="/profile">{t("update_profile_now")}</Link>
                </Button>
              )}
              <Button asChild size="sm" variant="pillSecondary">
                <Link href="/documents">{t("view")}</Link>
              </Button>
            </div>
          </div>
        );
      })}
    </>
  );
}
