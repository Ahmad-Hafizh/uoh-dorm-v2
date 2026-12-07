"use client";

import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  CloudLightning,
  Loader2,
  MapPin,
  Phone,
  RotateCcw,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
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

interface TransportBoardResponse {
  visible: boolean;
  config: Partial<TransportConfigDto> & { showBusScheduleToStudents: boolean };
  zones: TransportZoneDto[];
  trips: TransportTripDto[];
  todayDate: string;
  tomorrowDate: string;
  todayOverrides: CampusDayOverrideDto[];
  tomorrowOverrides: CampusDayOverrideDto[];
  myCheckins: StudentBusCheckinDto[];
}

export function StudentBusBoardCard() {
  const { t, lang } = useI18n();
  const [board, setBoard] = useState<TransportBoardResponse | null>(null);
  const [selectedDayTab, setSelectedDayTab] = useState<"today" | "tomorrow">("today");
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

  // Strict Admin visibility toggle: render 0 DOM when hidden or not yet loaded
  if (!board || !board.visible) {
    return null;
  }

  const selectedDate = selectedDayTab === "today" ? board.todayDate : board.tomorrowDate;
  const activeOverrides =
    selectedDayTab === "today" ? board.todayOverrides : board.tomorrowOverrides;
  const currentCheckin = board.myCheckins.find((c) => c.date === selectedDate) ?? null;

  const outboundTrips = board.trips
    .filter((tr) => tr.direction === "OUTBOUND")
    .sort((a, b) => a.departureMinute - b.departureMinute);
  const returnTrips = board.trips
    .filter((tr) => tr.direction === "RETURN")
    .sort((a, b) => a.departureMinute - b.departureMinute);

  const adminNotice =
    lang === "ar"
      ? board.config.noticeAr || board.config.noticeEn
      : board.config.noticeEn || board.config.noticeAr;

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

  const renderTripList = (title: string, list: TransportTripDto[]) => {
    if (list.length === 0) return null;
    return (
      <div className="space-y-2 text-start">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
        <div className="space-y-2">
          {list.map((trip) => {
            const tripWait =
              lang === "ar"
                ? trip.waitingPointAr || trip.waitingPointEn
                : trip.waitingPointEn || trip.waitingPointAr;
            return (
              <div
                key={trip.id}
                className="rounded-2xl border border-border-subtle bg-slate-50/60 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      dir="ltr"
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-900 border border-slate-200 tabular-nums"
                    >
                      <Clock className="h-3 w-3 text-primary" />
                      {trip.departureTime}
                    </span>
                    {tripWait && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                        <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                        <span>{tripWait}</span>
                      </span>
                    )}
                  </div>
                </div>

                {trip.assignments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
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
                      return (
                        <div
                          key={a.id}
                          className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-white px-2.5 py-1.5 text-[11px] border border-slate-200/80 text-slate-700"
                        >
                          <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                            <Bus className="h-3 w-3 text-primary shrink-0" />
                            <span>{a.bus.name}</span>
                          </span>
                          <span className="text-slate-500 tabular-nums">({a.bus.capacity})</span>
                          <span className="text-slate-300">·</span>
                          <span className="font-medium text-blue-800">{zoneText}</span>
                          {a.bus.plateNumber && (
                            <span
                              dir="ltr"
                              className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                            >
                              {a.bus.plateNumber}
                            </span>
                          )}
                          {busWait && (
                            <span className="text-slate-500">· {busWait}</span>
                          )}
                          {a.bus.driverName && (
                            <span className="inline-flex items-center gap-0.5 text-slate-500">
                              <User className="h-2.5 w-2.5" />
                              <span>{a.bus.driverName}</span>
                            </span>
                          )}
                          {a.bus.driverPhone && (
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-0.5 text-slate-500 tabular-nums"
                            >
                              <Phone className="h-2.5 w-2.5" />
                              <span>{a.bus.driverPhone}</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      className="rounded-[20px] border border-border bg-white p-4 sm:p-5 shadow-card space-y-4"
      data-testid="student-bus-board-card"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0 text-start">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              {t("board_title")}
            </h2>
            <p className="text-xs text-slate-500">{t("board_subtitle")}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Today / Tomorrow Date Switcher */}
          <div className="inline-flex items-center rounded-full bg-slate-100 p-1">
            {(["today", "tomorrow"] as const).map((tabKey) => {
              const active = selectedDayTab === tabKey;
              const iso = tabKey === "today" ? board.todayDate : board.tomorrowDate;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setSelectedDayTab(tabKey);
                    setEarlyPickerOpen(false);
                  }}
                  className={cn(
                    "h-8 rounded-full px-3 text-xs font-medium transition-all tabular-nums",
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                  data-testid={`bus-board-day-${tabKey}`}
                >
                  <span>{tabKey === "today" ? t("board_tab_today") : t("board_tab_tomorrow")}</span>{" "}
                  <span dir="ltr" className="text-[10px] text-slate-400">
                    ({iso.slice(5)})
                  </span>
                </button>
              );
            })}
          </div>

          <Link
            href="/schedule"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>{t("class_schedule")}</span>
            <ArrowRight className="h-3.5 w-3.5 rtl-flip" />
          </Link>
        </div>
      </div>

      {/* Optional Admin Notice */}
      {adminNotice && (
        <div className="rounded-2xl border border-blue-200/80 bg-blue-50/50 px-3.5 py-2.5 text-xs font-medium text-blue-950 text-start">
          {adminNotice}
        </div>
      )}

      {/* Synchronized Ta'liq Dirosah Banner for selected date */}
      {activeOverrides.length > 0 && (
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
      )}

      {/* Outbound & Return Trips Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderTripList(t("board_outbound_label"), outboundTrips)}
        {renderTripList(t("board_return_label"), returnTrips)}
      </div>

      {/* 1-Tap Check-in Action Bar */}
      <div
        className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3.5 space-y-2.5 text-start"
        data-testid="student-bus-checkin-bar"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-900">
            {t("board_checkin_title")} ·{" "}
            <span dir="ltr" className="font-mono text-slate-600 tabular-nums">
              {selectedDate}
            </span>
          </p>
        </div>

        {currentCheckin ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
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
            </div>

            <Button
              type="button"
              size="sm"
              variant="pillSecondary"
              disabled={busy}
              onClick={() => void cancelCheckin()}
              className="w-full sm:w-auto gap-1.5"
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
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="button"
                size="sm"
                variant="pillSecondary"
                disabled={busy}
                onClick={() => void submitCheckin("NOT_RIDING")}
                className="w-full sm:w-auto gap-1.5 border-amber-200 bg-white text-amber-900 hover:bg-amber-50"
                data-testid="bus-checkin-not-riding-btn"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-amber-600" />
                )}
                <span>{t("board_checkin_not_riding_btn")}</span>
              </Button>

              {returnTrips.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="pillSecondary"
                  disabled={busy}
                  onClick={() => setEarlyPickerOpen((v) => !v)}
                  className={cn(
                    "w-full sm:w-auto gap-1.5 bg-white",
                    earlyPickerOpen && "border-primary bg-blue-50 text-primary",
                  )}
                  data-testid="bus-checkin-early-return-btn"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  <span>{t("board_checkin_early_return_btn")}</span>
                </Button>
              )}
            </div>

            {earlyPickerOpen && returnTrips.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200/80 bg-white p-2.5"
                data-testid="bus-checkin-wave-picker"
              >
                <span className="text-xs font-medium text-slate-600">
                  {t("board_checkin_pick_wave")}
                </span>
                {returnTrips.map((rt) => (
                  <Button
                    key={rt.id}
                    type="button"
                    size="sm"
                    variant="pillPrimary"
                    disabled={busy}
                    onClick={() => void submitCheckin("EARLY_RETURN", rt.departureMinute)}
                    className="h-8 px-3 text-xs tabular-nums"
                    data-testid={`bus-checkin-wave-${rt.departureMinute}`}
                  >
                    <span dir="ltr">{rt.departureTime}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-[11px] text-slate-500">{t("board_checkin_optional_note")}</p>
      </div>
    </section>
  );
}
