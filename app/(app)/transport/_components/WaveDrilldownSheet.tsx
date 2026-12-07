"use client";

import { AlertTriangle, Building2, CalendarDays, Clock, DoorOpen } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { TransportBucketDto } from "@/lib/server/transport-analytics";

interface WaveDrilldownSheetProps {
  drilldown: {
    direction: "outbound" | "return";
    bucket: TransportBucketDto;
  } | null;
  onClose: () => void;
  onInspectStudent: (studentId: string) => void;
}

export function WaveDrilldownSheet({
  drilldown,
  onClose,
  onInspectStudent,
}: WaveDrilldownSheetProps) {
  const { t, lang, dir } = useI18n();
  const isRtl = dir === "rtl";

  const bucket = drilldown?.bucket ?? null;
  const alloc = bucket?.allocation;

  const statusTone =
    alloc?.status === "OVER_CAPACITY"
      ? "destructive"
      : alloc?.status === "NEAR_FULL"
        ? "warning"
        : "success";

  const statusLabel =
    alloc?.status === "OVER_CAPACITY"
      ? t("trans_status_over_capacity")
      : alloc?.status === "NEAR_FULL"
        ? t("trans_status_near_full")
        : t("trans_status_ok");

  return (
    <Sheet open={Boolean(drilldown)} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={isRtl ? "left" : "right"}
        dir={dir}
        className="w-full sm:max-w-lg flex flex-col p-0 gap-0 overflow-hidden"
        data-testid="wave-drilldown-sheet"
      >
        <div className="border-b border-border-subtle bg-slate-50/80 px-6 py-5 pe-12">
          <SheetHeader className="text-start space-y-2">
            <SheetTitle className="text-base font-bold text-slate-900">
              {drilldown?.direction === "outbound"
                ? t("trans_outbound_slot_title")
                : t("trans_return_wave_title")}{" "}
              <span dir="ltr" className="inline-block text-primary tabular-nums">
                {bucket?.label}
              </span>
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-500">
              {bucket
                ? `${bucket.riderCount} ${t("trans_riders_unit")} · ${alloc?.busesNeeded ?? 0} ${t("trans_buses_unit")} (${alloc?.allocatedCapacity ?? 0} ${t("trans_seats_unit")})`
                : ""}
            </SheetDescription>
            {alloc && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge tone={statusTone} label={`${statusLabel} (${alloc.loadPercent}%)`} dot />
                {bucket && bucket.longGapCount > 0 && (
                  <StatusBadge
                    tone="warning"
                    label={`${bucket.longGapCount} ${t("trans_long_gap_badge")}`}
                  />
                )}
              </div>
            )}
          </SheetHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2.5 bg-slate-50/40">
          {!bucket || bucket.students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              {t("trans_no_riders_in_wave")}
            </div>
          ) : (
            bucket.students.map((st) => {
              const displayName = lang === "ar" && st.arabicName ? st.arabicName : st.name;
              const buildingLabel =
                drilldown?.direction === "outbound"
                  ? st.firstBuilding || st.lastBuilding
                  : st.lastBuilding || st.firstBuilding;

              return (
                <div
                  key={st.studentId}
                  className="rounded-2xl border border-border-subtle bg-white p-3.5 shadow-control space-y-2 text-start"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                        {st.universityId && (
                          <span dir="ltr" className="font-mono tabular-nums">
                            {st.universityId}
                          </span>
                        )}
                        {st.roomNumber && (
                          <span className="inline-flex items-center gap-1">
                            <DoorOpen className="h-3 w-3 text-slate-400" />
                            <span dir="ltr" className="tabular-nums">
                              {st.roomNumber}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="pillSecondary"
                      onClick={() => onInspectStudent(st.studentId)}
                      className="shrink-0 h-8 px-3 text-xs gap-1"
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-primary" />
                      <span>{t("trans_view_schedule")}</span>
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums font-medium">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {st.earliestStartTime}–{st.latestEndTime}
                    </span>
                    {buildingLabel && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        <span>{buildingLabel}</span>
                      </span>
                    )}
                    {st.hasLongGap && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/80 tabular-nums">
                        <AlertTriangle className="h-3 w-3" />
                        <span>
                          {t("trans_long_gap_badge")} ({Math.round(st.maxGapMinutes / 60 * 10) / 10}h)
                        </span>
                      </span>
                    )}
                    {st.classExceptionsCount > 0 && (
                      <StatusBadge
                        tone="info"
                        label={`${st.classExceptionsCount} ${t("trans_class_ex_badge")}`}
                        className="text-[10px] py-0 px-1.5"
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
