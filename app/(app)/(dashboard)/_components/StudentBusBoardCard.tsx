"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import {
  Bus,
  CheckCircle2,
  ChevronDown,
  CloudLightning,
  Loader2,
  MapPin,
  Phone,
  RotateCcw,
  User,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { formatMinuteTo24h, type ScheduleDayOfWeek } from "@/lib/schedule/time";
import type {
  StudentBusCheckinDto,
  TransportConfigDto,
  TransportTripDto,
  TransportZoneDto,
} from "@/lib/server/transport-config";
import type { CampusDayOverrideDto } from "../../schedule/_lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";

interface DayTripsPayload {
  outbound: TransportTripDto[];
  return: TransportTripDto[];
  isOutboundDayOverride: boolean;
  isReturnDayOverride: boolean;
}

interface TransportBoardResponse {
  visible: boolean;
  showBusSchedule: boolean;
  showReturnWavesOnly: boolean;
  enableBusCheckin: boolean;
  studentNeedsTransport: boolean;
  config: Partial<TransportConfigDto> & {
    showBusScheduleToStudents: boolean;
    showReturnWavesOnly?: boolean;
    enableBusCheckin?: boolean;
  };
  zones: TransportZoneDto[];
  todayDate: string;
  todayDayOfWeek: ScheduleDayOfWeek;
  tomorrowDate: string;
  tomorrowDayOfWeek: ScheduleDayOfWeek;
  todayTrips: DayTripsPayload;
  tomorrowTrips: DayTripsPayload;
  todayReturnWaveMinutes: number[];
  tomorrowReturnWaveMinutes: number[];
  todayOverrides: CampusDayOverrideDto[];
  tomorrowOverrides: CampusDayOverrideDto[];
  myCheckins: StudentBusCheckinDto[];
}

const SHORT_DAY_KEY: Record<ScheduleDayOfWeek, string> = {
  SUNDAY: "sched_day_sun",
  MONDAY: "sched_day_mon",
  TUESDAY: "sched_day_tue",
  WEDNESDAY: "sched_day_wed",
  THURSDAY: "sched_day_thu",
  FRIDAY: "sched_day_fri",
  SATURDAY: "sched_day_sat",
};

const MORNING_CUTOFF_MINUTE = 9 * 60 + 30; // 09:30 Asia/Riyadh

function getRiyadhCurrentMinute(): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Riyadh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    return (Number.isFinite(hour) ? hour : 12) * 60 + (Number.isFinite(minute) ? minute : 0);
  } catch {
    return 12 * 60;
  }
}

function getDefaultDirectionForTab(tab: "today" | "tomorrow"): "RETURN" | "OUTBOUND" {
  if (tab === "today" && getRiyadhCurrentMinute() < MORNING_CUTOFF_MINUTE) {
    return "OUTBOUND";
  }
  return "RETURN";
}

function getBusDotClass(color: string | null | undefined): string {
  switch (color?.toLowerCase()) {
    case "emerald":
    case "green":
      return "bg-emerald-500";
    case "amber":
    case "yellow":
    case "orange":
      return "bg-amber-500";
    case "violet":
    case "purple":
      return "bg-violet-500";
    case "rose":
    case "red":
      return "bg-rose-500";
    default:
      return "bg-primary";
  }
}

export function StudentBusBoardCard() {
  const { t, lang } = useI18n();
  const [board, setBoard] = useState<TransportBoardResponse | null>(null);
  const [selectedDayTab, setSelectedDayTab] = useState<"today" | "tomorrow">("today");
  const [selectedDirection, setSelectedDirection] = useState<"RETURN" | "OUTBOUND">(() =>
    getDefaultDirectionForTab("today"),
  );
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);
  const [earlyPickerOpen, setEarlyPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadBoard = useCallback(async () => {
    try {
      const { data } = await api.get<TransportBoardResponse>("/transport/board");
      setBoard(data);
    } catch {
      // Non-critical dashboard widget: fail silently so main dashboard stays unobstructed
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get<TransportBoardResponse>("/transport/board");
        if (active) setBoard(data);
      } catch {
        // Ignore
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!board) {
    return null;
  }

  const canCheckin = board.enableBusCheckin && board.studentNeedsTransport;

  // State 1: Schedule hidden AND check-in unavailable -> render 0 DOM
  if (!board.showBusSchedule && !canCheckin) {
    return null;
  }

  const selectedDate = selectedDayTab === "today" ? board.todayDate : board.tomorrowDate;
  const activeOverrides =
    selectedDayTab === "today" ? board.todayOverrides : board.tomorrowOverrides;
  const activeReturnWaveMinutes =
    selectedDayTab === "today" ? board.todayReturnWaveMinutes : board.tomorrowReturnWaveMinutes;
  const currentCheckin = board.myCheckins.find((c) => c.date === selectedDate) ?? null;

  const handleSelectDayTab = (nextTab: "today" | "tomorrow") => {
    setSelectedDayTab(nextTab);
    setSelectedDirection(getDefaultDirectionForTab(nextTab));
    setExpandedTripId(null);
    setEarlyPickerOpen(false);
  };

  const submitCheckin = async (
    status: "NOT_RIDING" | "EARLY_RETURN",
    returnWaveMinute?: number,
  ) => {
    setBusy(true);
    try {
      const { data } = await api.put<{ checkin: StudentBusCheckinDto }>("/schedules/me/checkins", {
        date: selectedDate,
        status,
        ...(status === "EARLY_RETURN" ? { returnWaveMinute } : {}),
      });
      setBoard((prev) => {
        if (!prev) return prev;
        const others = prev.myCheckins.filter((c) => c.date !== selectedDate);
        return { ...prev, myCheckins: [...others, data.checkin] };
      });
      setEarlyPickerOpen(false);
      toast.success(t("board_checkin_saved_toast"));
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
      await loadBoard();
    } finally {
      setBusy(false);
    }
  };

  const cancelCheckin = async () => {
    setBusy(true);
    try {
      await api.delete(`/schedules/me/checkins/${encodeURIComponent(selectedDate)}`);
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          myCheckins: prev.myCheckins.filter((c) => c.date !== selectedDate),
        };
      });
      toast.success(t("board_checkin_cancelled_toast"));
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
      await loadBoard();
    } finally {
      setBusy(false);
    }
  };

  const renderDaySwitcher = () => (
    <div className="inline-flex items-center rounded-full bg-slate-100 p-0.5 shrink-0">
      {(["today", "tomorrow"] as const).map((tabKey) => {
        const active = selectedDayTab === tabKey;
        const dayEnum = tabKey === "today" ? board.todayDayOfWeek : board.tomorrowDayOfWeek;
        return (
          <button
            key={tabKey}
            type="button"
            onClick={() => handleSelectDayTab(tabKey)}
            className={cn(
              "h-7 rounded-full px-2.5 text-xs transition-all whitespace-nowrap",
              active
                ? "bg-white font-semibold text-slate-900 shadow-xs"
                : "font-medium text-slate-500 hover:text-slate-900",
            )}
            data-testid={`bus-board-day-${tabKey}`}
          >
            <span>{tabKey === "today" ? t("board_tab_today") : t("board_tab_tomorrow")}</span>
            <span className="ms-1 text-[11px] font-normal text-slate-400">
              {t(SHORT_DAY_KEY[dayEnum])}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderOverrideAlerts = () => {
    if (activeOverrides.length === 0) return null;
    return (
      <div className="space-y-2" data-testid="bus-board-override-banner">
        {activeOverrides.map((ov) => {
          const title = lang === "ar" ? ov.titleAr || ov.titleEn : ov.titleEn || ov.titleAr;
          const scopeLabel = ov.building ?? t("sched_ov_banner_all_campus");
          return (
            <Alert
              key={ov.id}
              variant={ov.type === "SUSPENDED" ? "destructive" : "warning"}
              size="slim"
            >
              <CloudLightning className="h-4 w-4" />
              <div className="text-start space-y-0.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 font-bold">
                  <span>{t("sched_ov_student_banner_title")}</span>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px]">
                    {scopeLabel}
                  </span>
                </div>
                <p className="font-semibold">{title}</p>
              </div>
            </Alert>
          );
        })}
      </div>
    );
  };

  const renderCheckinControls = () => (
    <div className="space-y-2.5 text-start" data-testid="student-bus-checkin-bar">
      {currentCheckin ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <StatusBadge
            tone={currentCheckin.status === "NOT_RIDING" ? "warning" : "info"}
            label={
              currentCheckin.status === "NOT_RIDING"
                ? t("board_checkin_reported_not_riding")
                : t("board_checkin_reported_early_return").replace(
                    "{time}",
                    currentCheckin.returnWaveTime ?? "",
                  )
            }
            dot
            data-testid="bus-checkin-active-badge"
          />

          <Button
            type="button"
            size="sm"
            variant="pillSecondary"
            disabled={busy}
            onClick={() => void cancelCheckin()}
            className="h-8 w-full sm:w-auto gap-1.5 text-xs"
            data-testid="bus-checkin-cancel-btn"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>{t("board_checkin_cancel_btn")}</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t("board_checkin_footer_prompt")}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="pillSecondary"
                disabled={busy}
                onClick={() => void submitCheckin("NOT_RIDING")}
                className="h-8 flex-1 sm:flex-none gap-1.5 text-xs border-amber-200/90 bg-white text-amber-900 hover:bg-amber-50"
                data-testid="bus-checkin-not-riding-btn"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                )}
                <span>{t("board_checkin_not_riding_btn")}</span>
              </Button>

              {activeReturnWaveMinutes.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="pillSecondary"
                  disabled={busy}
                  onClick={() => setEarlyPickerOpen((v) => !v)}
                  className={cn(
                    "h-8 flex-1 sm:flex-none gap-1.5 text-xs bg-white",
                    earlyPickerOpen && "border-primary bg-blue-50 text-primary",
                  )}
                  data-testid="bus-checkin-early-return-btn"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>{t("board_checkin_early_return_btn")}</span>
                </Button>
              )}
            </div>
          </div>

          {earlyPickerOpen && activeReturnWaveMinutes.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
              data-testid="bus-checkin-wave-picker"
            >
              <span className="text-xs text-slate-500 me-1">
                {t("board_checkin_pick_wave")}
              </span>
              {activeReturnWaveMinutes.map((minute) => (
                <Button
                  key={minute}
                  type="button"
                  size="sm"
                  variant="pillPrimary"
                  disabled={busy}
                  onClick={() => void submitCheckin("EARLY_RETURN", minute)}
                  className="h-7 px-3 text-xs tabular-nums"
                  data-testid={`bus-checkin-wave-${minute}`}
                >
                  <span dir="ltr">{formatMinuteTo24h(minute)}</span>
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  // State 2: Schedule hidden, Check-in enabled & student needs transport -> Compact 1-strip Check-in Card
  if (!board.showBusSchedule && canCheckin) {
    return (
      <section
        className="rounded-[20px] border border-border bg-white px-4 py-3.5 sm:px-5 sm:py-4 shadow-card space-y-3"
        data-testid="student-bus-checkin-only-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 text-start">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
              <Bus className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 truncate">
              {t("board_checkin_strip_title")}
            </h2>
          </div>

          {renderDaySwitcher()}
        </div>

        {renderOverrideAlerts()}
        {renderCheckinControls()}
      </section>
    );
  }

  // State 3: Full Student Bus Schedule Board (Clean flat rows + expandable details + optional check-in footer)
  const dayTrips = selectedDayTab === "today" ? board.todayTrips : board.tomorrowTrips;
  const effectiveDirection: "RETURN" | "OUTBOUND" = board.showReturnWavesOnly
    ? "RETURN"
    : selectedDirection;
  const visibleTrips =
    effectiveDirection === "RETURN" ? dayTrips.return : dayTrips.outbound;
  const isDayOverride =
    effectiveDirection === "RETURN"
      ? dayTrips.isReturnDayOverride
      : dayTrips.isOutboundDayOverride;

  const adminNotice =
    lang === "ar"
      ? board.config.noticeAr || board.config.noticeEn
      : board.config.noticeEn || board.config.noticeAr;

  return (
    <section
      className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-3.5"
      data-testid="student-bus-board-card"
    >
      {/* Clean Header — No duplicate Class Schedule link */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 text-start">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <Bus className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
                {t("board_title")}
              </h2>
              {board.config.activeMode === "EXAM" && (
                <StatusBadge
                  tone="warning"
                  label={t("trans_mode_exam")}
                  className="text-[10px] py-0 px-1.5"
                />
              )}
            </div>
            {board.showReturnWavesOnly && (
              <p className="text-[11px] text-slate-500">{t("board_return_only_subtitle")}</p>
            )}
          </div>
        </div>

        {renderDaySwitcher()}
      </div>

      {/* Optional Admin Notice */}
      {adminNotice && (
        <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 px-3 py-2 text-xs font-medium text-blue-950 text-start">
          {adminNotice}
        </div>
      )}

      {/* Synchronized Ta'liq Dirosah Banner */}
      {renderOverrideAlerts()}

      {/* Direction Switcher (only when NOT showReturnWavesOnly) */}
      {!board.showReturnWavesOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center rounded-full bg-slate-100 p-0.5"
            role="tablist"
          >
            {(
              [
                { key: "RETURN", label: t("board_dir_return_short") },
                { key: "OUTBOUND", label: t("board_dir_morning_short") },
              ] as const
            ).map((opt) => {
              const active = effectiveDirection === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedDirection(opt.key);
                    setExpandedTripId(null);
                  }}
                  className={cn(
                    "h-7 rounded-full px-3 text-xs transition-all",
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "font-medium text-slate-500 hover:text-slate-900",
                  )}
                  data-testid={`bus-board-dir-${opt.key.toLowerCase()}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {isDayOverride && (
            <span className="text-[11px] font-medium text-blue-700">
              {t("board_day_custom_route_hint")}
            </span>
          )}
        </div>
      )}

      {/* Flat Scannable Trip Rows (divide-y) with Expandable Details */}
      {visibleTrips.length === 0 ? (
        <div className="py-5 text-center text-xs text-slate-400">
          {t("board_no_trips_for_day")}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {visibleTrips.map((trip) => {
            const isExpanded = expandedTripId === trip.id;
            const tripLabel =
              lang === "ar" ? trip.labelAr || trip.labelEn : trip.labelEn || trip.labelAr;
            const tripWait =
              lang === "ar"
                ? trip.waitingPointAr || trip.waitingPointEn
                : trip.waitingPointEn || trip.waitingPointAr;
            const tripNotes =
              lang === "ar" ? trip.notesAr || trip.notesEn : trip.notesEn || trip.notesAr;

            return (
              <div key={trip.id} data-testid={`bus-board-trip-row-${trip.id}`}>
                <button
                  type="button"
                  onClick={() => setExpandedTripId((prev) => (prev === trip.id ? null : trip.id))}
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-3 py-3 px-1 text-start rounded-xl transition-colors hover:bg-slate-50/80"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4 min-w-0 flex-1">
                    <span
                      dir="ltr"
                      className="text-base font-bold tracking-tight text-slate-900 tabular-nums shrink-0 sm:w-14"
                    >
                      {trip.departureTime}
                    </span>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 text-xs">
                      {trip.assignments.length > 0 ? (
                        trip.assignments.map((a) => {
                          const zoneText = a.zone
                            ? lang === "ar"
                              ? a.zone.nameAr
                              : a.zone.nameEn
                            : t("trans_all_zones_combined");
                          return (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1.5 min-w-0"
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full shrink-0",
                                  getBusDotClass(a.bus.color),
                                )}
                              />
                              <span className="font-semibold text-slate-900 shrink-0">
                                {a.bus.name}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600 truncate max-w-[180px] sm:max-w-[220px]">
                                {zoneText}
                              </span>
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-slate-400">
                          {tripLabel || t("trans_no_assigned_buses")}
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
                      isExpanded && "rotate-180 text-slate-700",
                    )}
                  />
                </button>

                {isExpanded && (
                  <div
                    className="pb-3.5 ps-1 sm:ps-[72px] pe-2 space-y-2 text-start text-xs"
                    data-testid={`bus-board-trip-details-${trip.id}`}
                  >
                    {(tripLabel || tripWait || tripNotes) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        {tripLabel && <span className="font-medium text-slate-700">{tripLabel}</span>}
                        {tripWait && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{tripWait}</span>
                          </span>
                        )}
                        {tripNotes && <span>{tripNotes}</span>}
                      </div>
                    )}

                    {trip.assignments.length > 0 && (
                      <div className="space-y-1.5">
                        {trip.assignments.map((a) => {
                          const zoneText = a.zone
                            ? lang === "ar"
                              ? a.zone.nameAr
                              : a.zone.nameEn
                            : t("trans_all_zones_combined");
                          const busWait =
                            lang === "ar"
                              ? a.waitingPointAr || a.waitingPointEn
                              : a.waitingPointEn || a.waitingPointAr;
                          const telHref = a.bus.driverPhone
                            ? `tel:${a.bus.driverPhone.replace(/[^\d+]/g, "")}`
                            : null;
                          return (
                            <div
                              key={a.id}
                              className="rounded-xl bg-slate-50/90 px-3 py-2 space-y-1 border border-slate-100"
                            >
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                                  <span
                                    className={cn(
                                      "h-2 w-2 rounded-full shrink-0",
                                      getBusDotClass(a.bus.color),
                                    )}
                                  />
                                  <span>{a.bus.name}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                                  <Users className="h-3 w-3 text-slate-400" />
                                  <span>
                                    {a.bus.capacity} {t("trans_seats_unit")}
                                  </span>
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="font-medium text-blue-800">{zoneText}</span>
                                {a.bus.plateNumber && (
                                  <span
                                    dir="ltr"
                                    className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 border border-slate-200/80"
                                  >
                                    {a.bus.plateNumber}
                                  </span>
                                )}
                              </div>

                              {(busWait || a.bus.driverName || a.bus.driverPhone || a.notes) && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                                  {busWait && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                                      <span>{busWait}</span>
                                    </span>
                                  )}
                                  {a.bus.driverName && (
                                    <span className="inline-flex items-center gap-1">
                                      <User className="h-3 w-3 text-slate-400 shrink-0" />
                                      <span>{a.bus.driverName}</span>
                                    </span>
                                  )}
                                  {a.bus.driverPhone && telHref && (
                                    <a
                                      href={telHref}
                                      dir="ltr"
                                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline tabular-nums"
                                    >
                                      <Phone className="h-3 w-3 shrink-0" />
                                      <span>{a.bus.driverPhone}</span>
                                    </a>
                                  )}
                                  {a.notes && <span className="text-slate-500">{a.notes}</span>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Hairline-Separated 1-Tap Check-in Footer (only when enabled & student needs transport) */}
      {canCheckin && (
        <div className="border-t border-slate-100 pt-3">
          {renderCheckinControls()}
        </div>
      )}
    </section>
  );
}
