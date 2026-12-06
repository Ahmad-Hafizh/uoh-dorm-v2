"use client";

import { useI18n } from "@/context/I18nContext";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileEdit,
  Loader2,
  Pin,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/shared/RichTextContent";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { Announcement } from "../_lib/studentDashboard";

const CATEGORY_BADGE_MAP: Record<string, { tone: StatusTone; i18nKey: string }> = {
  URGENT: { tone: "destructive", i18nKey: "cat_urgent" },
  TRANSPORT: { tone: "warning", i18nKey: "cat_transport" },
  IMMIGRATION: { tone: "info", i18nKey: "cat_immigration" },
  EVENT: { tone: "info", i18nKey: "cat_event" },
  GENERAL: { tone: "neutral", i18nKey: "cat_general" },
};

export function AnnouncementItem({
  a,
  onAcknowledge,
  isAcknowledging = false,
}: {
  a: Announcement;
  onAcknowledge?: (id: string) => void;
  isAcknowledging?: boolean;
}) {
  const { t, lang } = useI18n();
  const title = lang === "ar" ? a.title_ar : a.title_en;
  const body = lang === "ar" ? a.body_ar : a.body_en;
  const categoryKey = (a.category || "GENERAL").toUpperCase();
  const isUrgent = categoryKey === "URGENT";
  const categoryConfig = CATEGORY_BADGE_MAP[categoryKey] ?? CATEGORY_BADGE_MAP.GENERAL;

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        isUrgent
          ? "border-rose-200 bg-rose-50/40"
          : a.pinned
            ? "border-primary/30 bg-blue-50/30"
            : "border-border-subtle bg-white hover:border-slate-200"
      }`}
    >
      {/* Category, Pinned Badge, and Date */}
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={categoryConfig.tone} label={t(categoryConfig.i18nKey)} />
        {a.pinned && (
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Pin className="h-2.5 w-2.5" />
            <span>{t("pinned")}</span>
          </span>
        )}
        <span dir="ltr" className="ms-auto text-[11px] font-medium text-slate-500 tabular-nums">
          {new Date(a.created_at).toLocaleDateString()}
        </span>
      </div>

      {/* Title */}
      <div className="mt-2 flex items-center gap-1.5">
        {isUrgent && <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />}
        <h4
          className={`text-sm font-semibold line-clamp-1 ${
            isUrgent ? "font-bold text-rose-950" : "text-slate-900"
          }`}
        >
          {title}
        </h4>
      </div>

      {/* Rich Text Body with line clamp */}
      <div className="mt-1 text-xs leading-relaxed text-slate-600 line-clamp-2">
        <RichTextContent text={body} />
      </div>

      {/* Smart Form Action Bar (if form_id) */}
      {a.form_id && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-slate-50/80 p-2.5 sm:p-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileEdit className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate text-xs font-medium text-slate-800">
              {a.form_status?.title || t("forms")}
            </span>
          </div>
          <div className="shrink-0">
            {a.form_status?.has_responded ? (
              <StatusBadge tone="success" label={t("form_completed_badge")} />
            ) : a.form_status?.is_closed || !a.form_status?.is_active ? (
              <StatusBadge tone="neutral" label={t("form_closed_badge")} />
            ) : (
              <Button asChild variant="pillPrimary" size="sm" className="gap-1">
                <Link href={`/f/${a.form_id}`}>
                  <span>{t("fill_out_form")}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Footer: Author and Inline Acknowledge */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        <span className="truncate">— {a.author_name}</span>

        {onAcknowledge && (
          <div className="shrink-0">
            {a.has_acknowledged ? (
              <StatusBadge tone="success" label={t("acknowledged_badge")} />
            ) : (
              <Button
                type="button"
                size="sm"
                variant="pillSecondary"
                onClick={() => onAcknowledge(a.id)}
                disabled={isAcknowledging}
                className={
                  isUrgent
                    ? "gap-1.5 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    : "gap-1.5"
                }
              >
                {isAcknowledging ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${isUrgent ? "text-amber-700" : "text-slate-500"}`}
                  />
                )}
                <span>{t("acknowledge_btn")}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
