"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bus,
  Check,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { SAUDI_ACADEMIC_DAYS, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import type {
  TransportScheduleModeValue,
  TransportTripDirectionValue,
} from "@/lib/schedule/transport-config-validation";
import type {
  AutoSuggestRationaleCode,
  AutoSuggestedTripSuggestion,
} from "@/lib/schedule/transport-auto-suggest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";

interface AutoSuggestApiResponse {
  term: { id: string; code: string; nameEn: string; nameAr: string } | null;
  day: ScheduleDayOfWeek;
  date?: string | null;
  direction: TransportTripDirectionValue;
  mode: TransportScheduleModeValue;
  waves: number[];
  afterLastWaveCount: number;
  suggestions: AutoSuggestedTripSuggestion[];
}

interface AutoSuggestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  termId: string | null;
  activeMode: TransportScheduleModeValue;
  isAdmin?: boolean;
  initialDay: ScheduleDayOfWeek;
  examDates?: string[];
  initialExamDate?: string | null;
  onApplied: () => Promise<void>;
}

const DAY_SHORT_KEY: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "sched_day_sun",
  MONDAY: "sched_day_mon",
  TUESDAY: "sched_day_tue",
  WEDNESDAY: "sched_day_wed",
  THURSDAY: "sched_day_thu",
  FRIDAY: "sched_day_fri",
  SATURDAY: "sched_day_sat",
};

const DAY_FULL_KEY: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "sched_day_sunday",
  MONDAY: "sched_day_monday",
  TUESDAY: "sched_day_tuesday",
  WEDNESDAY: "sched_day_wednesday",
  THURSDAY: "sched_day_thursday",
  FRIDAY: "sched_day_friday",
  SATURDAY: "sched_day_saturday",
};

const RETURN_WAVE_PRESETS = [
  { id: "12:00,13:00,15:00", label: "12:00 / 13:00 / 15:00" },
  { id: "12:00,15:00", label: "12:00 / 15:00" },
  { id: "12:00,13:00,14:00,15:00", label: "12:00 / 13:00 / 14:00 / 15:00" },
] as const;

function rationaleBadgeProps(code: AutoSuggestRationaleCode): {
  tone: "success" | "info" | "warning" | "destructive" | "neutral";
  key: string;
} {
  switch (code) {
    case "DEDICATED_BY_ZONE":
      return { tone: "info", key: "trans_as_rationale_dedicated" };
    case "COMBINED_EFFICIENT":
      return { tone: "success", key: "trans_as_rationale_combined" };
    case "SINGLE_ZONE":
      return { tone: "success", key: "trans_as_rationale_single_zone" };
    case "OVER_CAPACITY":
      return { tone: "destructive", key: "trans_as_rationale_over_capacity" };
    default:
      return { tone: "neutral", key: "trans_as_rationale_no_demand" };
  }
}

export function AutoSuggestDialog({
  open,
  onOpenChange,
  termId,
  activeMode,
  isAdmin = true,
  initialDay,
  examDates = [],
  initialExamDate = null,
  onApplied,
}: AutoSuggestDialogProps) {
  const { t, lang } = useI18n();
  const isExamMode = activeMode === "EXAM";

  const [day, setDay] = useState<ScheduleDayOfWeek>(initialDay);
  const [examDate, setExamDate] = useState<string>(initialExamDate ?? examDates[0] ?? "");
  const [direction, setDirection] = useState<TransportTripDirectionValue>("RETURN");
  const [wavePreset, setWavePreset] = useState<string>("12:00,13:00,15:00");
  const [customWavesDraft, setCustomWavesDraft] = useState("12:00, 13:00, 15:00");
  const [appliedCustomWaves, setAppliedCustomWaves] = useState("12:00, 13:00, 15:00");
  const [reloadNonce, setReloadNonce] = useState(0);

  const [fetched, setFetched] = useState<{
    key: string;
    data: AutoSuggestApiResponse | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const [confirmTarget, setConfirmTarget] = useState<"DAY" | "DEFAULT" | null>(null);
  const [applying, setApplying] = useState(false);

  const effectiveExamDate = examDate || initialExamDate || examDates[0] || "";

  const wavesParam =
    !isExamMode && direction === "RETURN"
      ? wavePreset === "custom"
        ? appliedCustomWaves.trim()
        : wavePreset
      : "";

  const requestKey = open
    ? `${activeMode}|${termId ?? ""}|${isExamMode ? effectiveExamDate : day}|${direction}|${wavesParam}|${reloadNonce}`
    : "";

  const isLoading = open && fetched.key !== requestKey;

  useEffect(() => {
    if (!open || !requestKey) return;
    let active = true;

    (async () => {
      try {
        const params = new URLSearchParams();
        if (termId) params.set("termId", termId);
        params.set("mode", activeMode);
        if (isExamMode) {
          if (effectiveExamDate) params.set("date", effectiveExamDate);
        } else {
          params.set("day", day);
        }
        params.set("direction", direction);
        if (!isExamMode && direction === "RETURN" && wavesParam) {
          params.set("waves", wavesParam);
        }
        const { data } = await api.get<AutoSuggestApiResponse>(
          `/transport/trips/auto-suggest?${params.toString()}`,
        );
        if (active) {
          setFetched({ key: requestKey, data, error: null });
        }
      } catch (err) {
        if (active) {
          const detail = axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined;
          setFetched({
            key: requestKey,
            data: null,
            error: formatApiError(detail),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [open, requestKey, activeMode, isExamMode, termId, day, effectiveExamDate, direction, wavesParam]);

  const data = fetched.data;
  const activeSuggestions = (data?.suggestions ?? []).filter(
    (s) => s.assignments.length > 0,
  );
  const canApply = !isLoading && activeSuggestions.length > 0 && !applying;
  const resolvedExamDate = data?.date ?? effectiveExamDate;

  const handleOpenChange = (next: boolean) => {
    if (applying) return;
    if (next) {
      setDay(initialDay);
      setExamDate(initialExamDate ?? examDates[0] ?? "");
    }
    onOpenChange(next);
  };

  const handleApply = async (target: "DAY" | "DEFAULT") => {
    if (activeSuggestions.length === 0) return;
    setApplying(true);
    try {
      const tripsPayload = activeSuggestions.map((s, idx) => ({
        departureMinute: s.departureMinute,
        labelEn: isExamMode
          ? direction === "RETURN"
            ? `Exam Return ${s.departureTime}`
            : `Exam Departure ${s.departureTime}`
          : direction === "RETURN"
            ? `Return Wave ${s.departureTime}`
            : `Morning Departure ${s.departureTime}`,
        labelAr: isExamMode
          ? direction === "RETURN"
            ? `عودة الاختبار ${s.departureTime}`
            : `ذهاب الاختبار ${s.departureTime}`
          : direction === "RETURN"
            ? `موجة العودة ${s.departureTime}`
            : `الرحلة الصباحية ${s.departureTime}`,
        isActive: true,
        sortOrder: idx + 1,
        assignments: s.assignments.map((a) => ({
          busId: a.busId,
          zoneId: a.zoneId,
        })),
      }));

      if (isExamMode) {
        await api.post("/transport/trips/apply-day-schedule", {
          mode: "EXAM",
          direction,
          specificDate: target === "DAY" && resolvedExamDate ? resolvedExamDate : null,
          trips: tripsPayload,
        });
      } else {
        await api.post("/transport/trips/apply-day-schedule", {
          mode: "REGULAR",
          direction,
          dayOfWeek: target === "DAY" ? day : null,
          trips: tripsPayload,
        });
      }

      const targetLabel = isExamMode ? resolvedExamDate : t(DAY_FULL_KEY[day]);
      toast.success(
        target === "DAY"
          ? t("trans_as_applied_day_toast").replace("{day}", targetLabel)
          : t("trans_as_applied_default_toast"),
      );
      setConfirmTarget(null);
      onOpenChange(false);
      await onApplied();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setApplying(false);
    }
  };

  const dayLabel = isExamMode
    ? resolvedExamDate || t("exam_date_label")
    : t(DAY_FULL_KEY[day]);

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="w-[calc(100vw-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl"
          data-testid="auto-suggest-dialog"
        >
          <DialogHeader className="text-start">
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              <span>{t("trans_as_title")}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t("trans_as_desc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Controls: Day / Exam Date + Direction */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {isExamMode ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {examDates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-slate-100 p-1">
                      {examDates.slice(0, 8).map((d) => {
                        const active = effectiveExamDate === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            dir="ltr"
                            onClick={() => setExamDate(d)}
                            className={cn(
                              "h-7 rounded-full px-2.5 text-xs tabular-nums transition-all",
                              active
                                ? "bg-white font-semibold text-slate-900 shadow-xs"
                                : "font-medium text-slate-600 hover:text-slate-900",
                            )}
                          >
                            {d.slice(5)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <Input
                    type="date"
                    dir="ltr"
                    value={effectiveExamDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="h-8 w-[145px] text-xs tabular-nums"
                    data-testid="auto-suggest-exam-date-input"
                  />
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1">
                  {SAUDI_ACADEMIC_DAYS.map((d) => {
                    const active = day === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDay(d)}
                        className={cn(
                          "h-7 rounded-full px-3 text-xs transition-all",
                          active
                            ? "bg-white font-semibold text-slate-900 shadow-xs"
                            : "font-medium text-slate-600 hover:text-slate-900",
                        )}
                        data-testid={`auto-suggest-day-${d.toLowerCase()}`}
                      >
                        {t(DAY_SHORT_KEY[d])}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="inline-flex items-center rounded-full bg-slate-100 p-1 self-start sm:self-auto">
                {(
                  [
                    { key: "RETURN", label: t("board_dir_return_short") },
                    { key: "OUTBOUND", label: t("board_dir_morning_short") },
                  ] as const
                ).map((opt) => {
                  const active = direction === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDirection(opt.key)}
                      className={cn(
                        "h-7 rounded-full px-3 text-xs transition-all",
                        active
                          ? "bg-white font-semibold text-slate-900 shadow-xs"
                          : "font-medium text-slate-600 hover:text-slate-900",
                      )}
                      data-testid={`auto-suggest-dir-${opt.key.toLowerCase()}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Return Wave Presets (REGULAR mode only) */}
            {!isExamMode && direction === "RETURN" && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5 text-start">
                <p className="text-[11px] font-semibold text-slate-600">
                  {t("trans_as_wave_presets_label")}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {RETURN_WAVE_PRESETS.map((preset) => {
                    const active = wavePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setWavePreset(preset.id)}
                        dir="ltr"
                        className={cn(
                          "h-7 rounded-full border px-3 text-xs font-medium tabular-nums transition-colors",
                          active
                            ? "border-primary bg-blue-50 text-primary font-semibold"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setWavePreset("custom")}
                    className={cn(
                      "h-7 rounded-full border px-3 text-xs font-medium transition-colors",
                      wavePreset === "custom"
                        ? "border-primary bg-blue-50 text-primary font-semibold"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                    )}
                  >
                    {t("trans_as_preset_custom")}
                  </button>
                </div>

                {wavePreset === "custom" && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <Input
                      dir="ltr"
                      value={customWavesDraft}
                      onChange={(e) => setCustomWavesDraft(e.target.value)}
                      placeholder="12:00, 13:00, 15:00"
                      className="h-8 max-w-xs bg-white text-xs tabular-nums"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="pillSecondary"
                      onClick={() => {
                        setAppliedCustomWaves(customWavesDraft);
                        setReloadNonce((n) => n + 1);
                      }}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t("trans_as_recalculate_btn")}</span>
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* After-Last-Wave Warning */}
            {data && data.afterLastWaveCount > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 text-start">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  {t("trans_as_after_last_wave_hint").replace(
                    "{count}",
                    String(data.afterLastWaveCount),
                  )}
                </span>
              </div>
            )}

            {/* Comparison Table */}
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>{t("loading")}</span>
              </div>
            ) : fetched.error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 text-start">
                {fetched.error}
              </div>
            ) : !data || data.suggestions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                {t("trans_as_no_suggestions")}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 text-start whitespace-nowrap">
                        {t("trans_as_col_time")}
                      </th>
                      <th className="px-3 py-2.5 text-start">
                        {t("trans_as_col_demand")}
                      </th>
                      <th className="px-3 py-2.5 text-start">
                        {t("trans_as_col_allocation")}
                      </th>
                      <th className="px-3 py-2.5 text-start whitespace-nowrap">
                        {t("trans_as_col_load")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {data.suggestions.map((item) => {
                      const badge = rationaleBadgeProps(item.rationaleCode);
                      return (
                        <tr
                          key={item.departureMinute}
                          className="align-top"
                          data-testid={`auto-suggest-row-${item.departureMinute}`}
                        >
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              dir="ltr"
                              className="inline-block font-bold text-sm text-slate-900 tabular-nums"
                            >
                              {item.departureTime}
                            </span>
                          </td>

                          <td className="px-3 py-3 space-y-1">
                            <div className="font-semibold text-slate-900 tabular-nums">
                              {item.riderCount} {t("trans_riders_unit")}
                            </div>
                            {item.zoneBreakdown.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {item.zoneBreakdown
                                  .filter((z) => z.riderCount > 0)
                                  .map((z) => (
                                    <span
                                      key={z.zoneId ?? z.zoneCode}
                                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 tabular-nums"
                                    >
                                      {lang === "ar" ? z.nameAr : z.nameEn}: {z.riderCount}
                                    </span>
                                  ))}
                              </div>
                            )}
                            {item.potentialEarlyReleaseCount > 0 && (
                              <p className="text-[10px] text-amber-700 tabular-nums">
                                +{item.potentialEarlyReleaseCount}{" "}
                                {t("trans_as_early_release_hint")}
                              </p>
                            )}
                          </td>

                          <td className="px-3 py-3">
                            {item.assignments.length === 0 ? (
                              <span className="text-slate-400">
                                {t("trans_as_no_bus_needed")}
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {item.assignments.map((a) => {
                                  const zoneLabel = a.zoneId
                                    ? lang === "ar"
                                      ? a.zoneNameAr || a.zoneNameEn
                                      : a.zoneNameEn || a.zoneNameAr
                                    : t("trans_all_zones_combined");
                                  return (
                                    <span
                                      key={a.busId}
                                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-800 tabular-nums"
                                    >
                                      <Bus className="h-3 w-3 text-primary shrink-0" />
                                      <strong className="font-semibold">{a.busName}</strong>
                                      <span className="text-slate-500">({a.capacity})</span>
                                      <span className="text-slate-300">·</span>
                                      <span>{zoneLabel}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-3 space-y-1 whitespace-nowrap">
                            {item.riderCount > 0 && (
                              <div className="font-semibold text-slate-800 tabular-nums">
                                {item.loadPercent}% ({item.riderCount}/{item.allocatedCapacity})
                              </div>
                            )}
                            <StatusBadge
                              tone={badge.tone}
                              label={t(badge.key)}
                              className="text-[10px] py-0 px-1.5"
                            />
                            {item.unassignedRiders > 0 && (
                              <p className="text-[10px] font-semibold text-rose-600 tabular-nums">
                                +{item.unassignedRiders} {t("trans_as_overflow_unit")}
                              </p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between sm:items-center pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={applying}
              onClick={() => onOpenChange(false)}
            >
              {isAdmin ? t("cancel") : t("close")}
            </Button>

            {isAdmin && (
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="pillSecondary"
                  disabled={!canApply}
                  onClick={() => setConfirmTarget("DEFAULT")}
                  className="gap-1.5"
                  data-testid="auto-suggest-apply-default-btn"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{t("trans_as_apply_default_btn")}</span>
                </Button>
                <Button
                  type="button"
                  variant="pillPrimary"
                  disabled={!canApply || (isExamMode && !resolvedExamDate)}
                  onClick={() => setConfirmTarget("DAY")}
                  className="gap-1.5"
                  data-testid="auto-suggest-apply-day-btn"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t("trans_as_apply_day_btn").replace("{day}", dayLabel)}</span>
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(next) => !next && setConfirmTarget(null)}
        title={
          confirmTarget === "DAY"
            ? t("trans_as_confirm_day_title").replace("{day}", dayLabel)
            : t("trans_as_confirm_default_title")
        }
        description={
          confirmTarget === "DAY"
            ? t("trans_as_confirm_day_desc").replace("{day}", dayLabel)
            : t("trans_as_confirm_default_desc")
        }
        confirmLabel={t("save")}
        loading={applying}
        onConfirm={() => {
          if (confirmTarget) void handleApply(confirmTarget);
        }}
      />
    </>
  );
}
