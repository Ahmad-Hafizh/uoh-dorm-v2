"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, ExternalLink, FileEdit, Clock } from "lucide-react";
import { Announcement } from "../_lib/types";
import { AnnouncementsPageState } from "../_lib/useAnnouncementsPage";

export function AnnouncementLinkedForm({
  state,
  a,
}: {
  state: AnnouncementsPageState;
  a: Announcement;
}) {
  const { t, isStaff, lang } = state;
  return (
    <>
      {a.form_id && (
        <div className="mt-4 p-3.5 rounded-lg border border-slate-200/90 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Form icon, Form title & Deadline/Questions info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary shrink-0">
              <FileEdit className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {a.form_status?.title || t("forms")}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5 flex-wrap">
                {a.form_status?.closes_at && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3 text-muted-foreground" />
                    <span>
                      {t("closes_at_label")}:{" "}
                      {new Date(a.form_status.closes_at).toLocaleDateString()}
                    </span>
                  </span>
                )}
                {a.form_status?.question_count ? (
                  <span>
                    {a.form_status.closes_at && "· "}
                    {a.form_status.question_count} {t("questions_count_label")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right: Sole action & status area */}
          <div className="flex items-center gap-2 ms-auto sm:ms-0">
            {!isStaff ? (
              a.form_status?.has_responded ? (
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 gap-1 text-[11px] font-medium h-7">
                    <Check className="h-3 w-3" />
                    {t("form_completed_badge")}
                  </Badge>
                  <Link href={`/forms?formId=${a.form_id}`}>
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-medium">
                      <FileEdit className="h-3.5 w-3.5" />
                      <span>{t("view_edit_response")}</span>
                    </Button>
                  </Link>
                </div>
              ) : a.form_status?.is_closed || !a.form_status?.is_active ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled
                  className="h-8 text-xs cursor-not-allowed opacity-60"
                >
                  <span>{t("form_closed_badge")}</span>
                </Button>
              ) : (
                <Link href={`/forms?formId=${a.form_id}`}>
                  <Button size="sm" className="h-8 gap-1.5 text-xs font-medium shadow-xs">
                    <span>{t("fill_out_form")}</span>
                    <span>{lang === "ar" ? "←" : "→"}</span>
                  </Button>
                </Link>
              )
            ) : (
              <Link href={`/forms?formId=${a.form_id}`}>
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-medium">
                  <span>{t("view_responses")}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
