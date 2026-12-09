"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { CalendarRange, X } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import type { CalendarTransportSuggestion } from "@/lib/calendar/transport-suggestions";
import type { TransportScheduleModeValue } from "@/lib/schedule/transport-config-validation";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { formatGregorianShortRange } from "../../calendar/_lib/calendar-ui";

interface SuggestionsApiResponse {
  todayDate: string;
  activeMode: TransportScheduleModeValue;
  suggestions: CalendarTransportSuggestion[];
}

interface CalendarTransportSuggestionsBannerProps {
  isAdmin: boolean;
  activeOperationalMode: TransportScheduleModeValue;
  onApplied: () => void | Promise<void>;
}

export function CalendarTransportSuggestionsBanner({
  isAdmin,
  activeOperationalMode,
  onApplied,
}: CalendarTransportSuggestionsBannerProps) {
  const { t, lang } = useI18n();
  const [todayDate, setTodayDate] = useState("");
  const [suggestions, setSuggestions] = useState<CalendarTransportSuggestion[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState<CalendarTransportSuggestion | null>(null);
  const [applying, setApplying] = useState(false);

  const [refreshTick, setRefreshTick] = useState(0);

  const loadSuggestions = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get<SuggestionsApiResponse>("/calendar/transport-suggestions");
        if (!active) return;
        setTodayDate(data.todayDate);
        setSuggestions(data.suggestions ?? []);
        try {
          const raw = window.sessionStorage.getItem(`uoh-cal-suggest-dismissed-${data.todayDate}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) setDismissedIds(new Set(parsed.map(String)));
          }
        } catch {
          // Ignore sessionStorage errors
        }
      } catch {
        // Non-blocking banner
      }
    })();
    return () => {
      active = false;
    };
  }, [activeOperationalMode, refreshTick]);

  const handleDismiss = (suggestionKey: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(suggestionKey);
      if (todayDate) {
        try {
          window.sessionStorage.setItem(
            `uoh-cal-suggest-dismissed-${todayDate}`,
            JSON.stringify([...next]),
          );
        } catch {
          // Ignore
        }
      }
      return next;
    });
  };

  const handleConfirmApply = async () => {
    if (!confirming) return;
    setApplying(true);
    try {
      await api.post(
        `/calendar/${encodeURIComponent(confirming.eventId)}/apply-transport-action`,
        {
          action: confirming.action,
          autoFillNotice: true,
        },
      );
      toast.success(t("cal_suggest_applied_toast"));
      setConfirming(null);
      await Promise.all([onApplied(), loadSuggestions()]);
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setApplying(false);
    }
  };

  const visibleSuggestions = suggestions.filter(
    (s) => !dismissedIds.has(`${s.eventId}:${s.action}`),
  );

  if (visibleSuggestions.length === 0) return null;

  const getActionButtonLabel = (action: CalendarTransportSuggestion["action"]) => {
    switch (action) {
      case "SUSPEND_DAY":
        return t("cal_suggest_apply_suspend");
      case "ENABLE_EXAM_MODE":
        return t("cal_suggest_apply_exam");
      case "ENABLE_BREAK_MODE":
        return t("cal_suggest_apply_break");
      case "RESUME_REGULAR":
        return t("cal_suggest_apply_resume");
    }
  };

  const buildConfirmDescription = (s: CalendarTransportSuggestion) => {
    if (s.action === "SUSPEND_DAY") {
      return t("cal_suggest_confirm_suspend_desc").replace("{dates}", s.targetDates.join(", "));
    }
    if (s.action === "ENABLE_EXAM_MODE") {
      return t("cal_suggest_confirm_exam_desc");
    }
    if (s.action === "ENABLE_BREAK_MODE") {
      const noticePreview = lang === "ar" ? s.suggestedBreakNoticeAr : s.suggestedBreakNoticeEn;
      return (
        <div className="space-y-2 text-start">
          <p>{t("cal_suggest_confirm_break_desc")}</p>
          {noticePreview && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
              {noticePreview}
            </div>
          )}
        </div>
      );
    }
    return t("cal_suggest_confirm_resume_desc");
  };

  return (
    <div className="space-y-2.5" data-testid="calendar-transport-suggestions-banner">
      {visibleSuggestions.map((s) => {
        const key = `${s.eventId}:${s.action}`;
        const title = lang === "ar" ? s.titleAr || s.titleEn : s.titleEn || s.titleAr;
        const dateRange = formatGregorianShortRange(s.startDate, s.endDate, lang);

        return (
          <div
            key={key}
            className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 min-w-0 text-start">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-primary shadow-xs">
                <CalendarRange className="h-4 w-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-primary">
                  {t("cal_suggest_banner_title")}
                </p>
                <p className="text-xs font-bold text-slate-900">
                  {title}{" "}
                  <span className="font-medium text-slate-600 tabular-nums">({dateRange})</span>
                </p>
                {s.action === "SUSPEND_DAY" && s.targetDates.length > 0 && (
                  <p dir="ltr" className="text-[11px] font-mono text-slate-600 text-start">
                    {s.targetDates.join(" · ")}
                  </p>
                )}
                {!isAdmin && (
                  <p className="text-[11px] text-slate-500">{t("cal_suggest_readonly_hint")}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
              {isAdmin && (
                <Button
                  type="button"
                  size="sm"
                  variant="pillPrimary"
                  onClick={() => setConfirming(s)}
                  className="gap-1.5"
                  data-testid={`apply-calendar-suggestion-${s.action.toLowerCase()}`}
                >
                  <span>{getActionButtonLabel(s.action)}</span>
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                shape="pill"
                aria-label={t("dismiss")}
                title={t("dismiss")}
                onClick={() => handleDismiss(key)}
                className="h-8 w-8 text-slate-500 hover:bg-white/80 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(next) => !next && setConfirming(null)}
        title={t("cal_suggest_confirm_title")}
        description={confirming ? buildConfirmDescription(confirming) : undefined}
        confirmLabel={confirming ? getActionButtonLabel(confirming.action) : t("confirm")}
        cancelLabel={t("cancel")}
        variant="default"
        loading={applying}
        onConfirm={handleConfirmApply}
      />
    </div>
  );
}
