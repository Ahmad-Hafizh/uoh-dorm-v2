"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ArrowRight, ExternalLink, FileEdit, Clock } from "lucide-react";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

const DATE_LOCALE: Record<string, string> = {
  ar: "ar-SA",
  en: "en-US",
};

export function AnnouncementLinkedForm({
  state,
  a,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
}) {
  const { t, isStaff, lang } = state;

  if (!a.form_id) return null;

  const locale = DATE_LOCALE[lang] ?? "en-US";

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-slate-50/80 p-3.5"
    >
      {/* Start: Form icon, Form title & Deadline/Questions info */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
          <FileEdit className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-900">
            {a.form_status?.title || t("forms")}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {a.form_status?.closes_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span>
                  {t("closes_at_label")}:{" "}
                  <span dir="ltr" className="tabular-nums">
                    {new Date(a.form_status.closes_at).toLocaleDateString(locale)}
                  </span>
                </span>
              </span>
            )}
            {a.form_status?.question_count ? (
              <span className="tabular-nums">
                {a.form_status.closes_at && "· "}
                {a.form_status.question_count} {t("questions_count_label")}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* End: Sole action & status area */}
      <div className="ms-auto flex items-center gap-2 sm:ms-0">
        {!isStaff ? (
          a.form_status?.has_responded ? (
            <StatusBadge tone="success" label={t("form_completed_badge")} />
          ) : a.form_status?.is_closed || !a.form_status?.is_active ? (
            <Button size="sm" variant="pillSecondary" disabled className="opacity-60">
              <span>{t("form_closed_badge")}</span>
            </Button>
          ) : (
            <Button asChild size="sm" variant="pillPrimary" className="gap-1.5">
              <Link href={`/f/${a.form_id}`}>
                <span>{t("fill_out_form")}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
              </Link>
            </Button>
          )
        ) : (
          <Button asChild size="sm" variant="pillSecondary" className="gap-1.5">
            <Link href={`/forms/${a.form_id}/responses`}>
              <span>{t("view_responses")}</span>
              <ExternalLink className="h-3.5 w-3.5 rtl-flip" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
