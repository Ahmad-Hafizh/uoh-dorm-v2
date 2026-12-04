"use client";

import { useI18n } from "@/context/I18nContext";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Megaphone,
  CheckCircle2,
  Bus,
  ShieldCheck,
  Calendar,
  Pin,
  Check,
  FileEdit,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/shared/RichTextContent";
import { Announcement } from "../_lib/studentDashboard";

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
  const isUrgent = (a.category || "").toUpperCase() === "URGENT";

  const renderCategoryBadge = (category?: string) => {
    switch (category) {
      case "URGENT":
        return (
          <Badge
            variant="outline"
            className="bg-red-50 text-red-700 border-red-200 gap-1 font-medium text-[10px] h-5"
          >
            <AlertTriangle className="h-2.5 w-2.5 text-red-600" />
            {t("cat_urgent")}
          </Badge>
        );
      case "TRANSPORT":
        return (
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-800 border-amber-200 gap-1 font-medium text-[10px] h-5"
          >
            <Bus className="h-2.5 w-2.5 text-amber-600" />
            {t("cat_transport")}
          </Badge>
        );
      case "IMMIGRATION":
        return (
          <Badge
            variant="outline"
            className="bg-blue-50 text-blue-700 border-blue-200 gap-1 font-medium text-[10px] h-5"
          >
            <ShieldCheck className="h-2.5 w-2.5 text-blue-600" />
            {t("cat_immigration")}
          </Badge>
        );
      case "EVENT":
        return (
          <Badge
            variant="outline"
            className="bg-purple-50 text-purple-700 border-purple-200 gap-1 font-medium text-[10px] h-5"
          >
            <Calendar className="h-2.5 w-2.5 text-purple-600" />
            {t("cat_event")}
          </Badge>
        );
      case "GENERAL":
      default:
        return (
          <Badge
            variant="outline"
            className="bg-slate-50 text-slate-700 border-slate-200 gap-1 font-medium text-[10px] h-5"
          >
            <Megaphone className="h-2.5 w-2.5 text-slate-500" />
            {t("cat_general")}
          </Badge>
        );
    }
  };

  return (
    <div
      className={`rounded-lg border p-3.5 transition-all shadow-xs ${
        isUrgent
          ? "border-red-300 bg-red-50/30 ring-1 ring-red-200/50"
          : a.pinned
            ? "border-primary/30 ring-1 ring-primary/20 bg-primary/[0.02]"
            : "border-slate-200 bg-white hover:border-primary/30"
      }`}
    >
      {/* Category, Pinned Badge, and Date */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {renderCategoryBadge(a.category)}
        {a.pinned && (
          <Badge className="bg-primary/10 text-primary hover:bg-primary/15 gap-1 text-[10px] font-medium h-5">
            <Pin className="h-2.5 w-2.5" />
            {t("pinned")}
          </Badge>
        )}
        <span className="text-[10px] text-muted-foreground tabular-nums ms-auto">
          {new Date(a.created_at).toLocaleDateString()}
        </span>
      </div>

      {/* Title */}
      <div className="flex items-center gap-1.5 mt-2">
        {isUrgent && <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />}
        <h4
          className={`font-semibold text-xs sm:text-sm line-clamp-1 ${
            isUrgent ? "text-red-950 font-bold" : "text-slate-900"
          }`}
        >
          {title}
        </h4>
      </div>

      {/* Rich Text Body with line clamp */}
      <div className="mt-1 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
        <RichTextContent text={body} />
      </div>

      {/* Smart Form Action Bar (if form_id) */}
      {a.form_id && (
        <div className="mt-2.5 p-2 rounded-md border border-slate-200/80 bg-slate-50/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileEdit className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="text-[11px] font-medium text-slate-800 truncate">
              {a.form_status?.title || t("forms")}
            </span>
          </div>
          <div className="shrink-0">
            {a.form_status?.has_responded ? (
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 gap-1 text-[10px] font-medium h-6">
                <Check className="h-2.5 w-2.5" />
                {t("form_completed_badge")}
              </Badge>
            ) : a.form_status?.is_closed || !a.form_status?.is_active ? (
              <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[10px] font-medium h-6">
                {t("form_closed_badge")}
              </Badge>
            ) : (
              <Link href={`/f/${a.form_id}`}>
                <Button size="sm" className="h-6 px-2 text-[10px] gap-1 shadow-xs font-medium">
                  <span>{t("fill_out_form")}</span>
                  <span>{lang === "ar" ? "←" : "→"}</span>
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Footer: Author and Inline Acknowledge */}
      <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-100 text-[10px] text-muted-foreground">
        <span className="truncate">— {a.author_name}</span>

        {onAcknowledge && (
          <div className="shrink-0">
            {a.has_acknowledged ? (
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 gap-1 text-[10px] font-medium h-5">
                <Check className="h-2.5 w-2.5 text-emerald-700" />
                <span>{t("acknowledged_badge")}</span>
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onAcknowledge(a.id)}
                disabled={isAcknowledging}
                className={
                  isUrgent
                    ? "h-6 px-2.5 text-[10px] gap-1 border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 font-medium"
                    : "h-6 px-2.5 text-[10px] gap-1 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-medium"
                }
              >
                <CheckCircle2
                  className={`h-3 w-3 ${isUrgent ? "text-amber-700" : "text-slate-500"}`}
                />
                <span>{t("acknowledge_btn")}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
