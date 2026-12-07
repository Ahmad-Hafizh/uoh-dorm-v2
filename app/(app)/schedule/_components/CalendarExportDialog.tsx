"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  Download,
  FileText,
  Laptop,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import { downloadScheduleIcs, type IcsScheduleEntry } from "@/lib/schedule/ics";
import { isOnlineScheduleEntry } from "@/lib/schedule/time";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CalendarExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  termName?: string | null;
  termCode?: string | null;
  termStartDate?: string | Date | null;
  termEndDate?: string | Date | null;
  entries: readonly IcsScheduleEntry[];
}

const REMINDER_OPTIONS = [
  { minutes: 10, labelKey: "cal_opt_10m" },
  { minutes: 15, labelKey: "cal_opt_15m" },
  { minutes: 30, labelKey: "cal_opt_30m" },
  { minutes: 60, labelKey: "cal_opt_1h" },
] as const;

export function CalendarExportDialog({
  open,
  onOpenChange,
  termName,
  termCode,
  termStartDate,
  termEndDate,
  entries,
}: CalendarExportDialogProps) {
  const { t } = useI18n();

  const [enableAlarm, setEnableAlarm] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState<number>(15);
  const [includeOnline, setIncludeOnline] = useState(true);
  const [includeDetails, setIncludeDetails] = useState(true);

  const onlineCount = useMemo(
    () => entries.filter((e) => isOnlineScheduleEntry(e)).length,
    [entries],
  );
  const selectedCount = useMemo(
    () => (includeOnline ? entries.length : entries.length - onlineCount),
    [entries.length, includeOnline, onlineCount],
  );

  const handleDownload = () => {
    if (selectedCount === 0) return;
    const { exportedCount } = downloadScheduleIcs({
      termName,
      termCode,
      termStartDate,
      termEndDate,
      entries,
      enableAlarm,
      reminderMinutes,
      includeOnline,
      includeDetails,
    });
    if (exportedCount > 0) {
      toast.success(t("sched_ics_downloaded"));
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[calc(100vw-2rem)] max-w-md rounded-2xl"
        data-testid="calendar-export-dialog"
      >
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <CalendarPlus className="h-5 w-5 text-primary shrink-0" />
            <span>{t("cal_dialog_title")}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {t("cal_dialog_desc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-start">
          {/* 1. Reminder Alarm Toggle + Time Chips */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-100 text-primary">
                  <Bell className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <Label
                    htmlFor="cal-enable-alarm"
                    className="text-xs font-semibold text-slate-900 cursor-pointer"
                  >
                    {t("cal_enable_alarm_label")}
                  </Label>
                  <p className="text-[11px] text-slate-500">{t("cal_enable_alarm_desc")}</p>
                </div>
              </div>
              <Switch
                id="cal-enable-alarm"
                checked={enableAlarm}
                onCheckedChange={setEnableAlarm}
                data-testid="cal-enable-alarm-switch"
              />
            </div>

            {enableAlarm && (
              <div className="space-y-1.5 border-t border-slate-200/70 pt-2.5">
                <p className="text-[11px] font-medium text-slate-600">
                  {t("cal_reminder_before_label")}
                </p>
                <div className="grid grid-cols-4 gap-1.5 rounded-full bg-white p-1 border border-slate-200/80">
                  {REMINDER_OPTIONS.map((opt) => {
                    const active = reminderMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => setReminderMinutes(opt.minutes)}
                        className={cn(
                          "h-8 rounded-full text-xs font-semibold transition-all tabular-nums",
                          active
                            ? "bg-primary text-white shadow-xs"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                        )}
                        data-testid={`cal-reminder-${opt.minutes}`}
                      >
                        {t(opt.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Include Online Classes */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-100 text-sky-700">
                <Laptop className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <Label
                  htmlFor="cal-include-online"
                  className="text-xs font-semibold text-slate-900 cursor-pointer"
                >
                  {t("cal_include_online_label")}
                </Label>
                <p className="text-[11px] text-slate-500">
                  {t("cal_include_online_desc").replace("{count}", String(onlineCount))}
                </p>
              </div>
            </div>
            <Switch
              id="cal-include-online"
              checked={includeOnline}
              onCheckedChange={setIncludeOnline}
              data-testid="cal-include-online-switch"
            />
          </div>

          {/* 3. Include Instructor & Course Details */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <Label
                  htmlFor="cal-include-details"
                  className="text-xs font-semibold text-slate-900 cursor-pointer"
                >
                  {t("cal_include_details_label")}
                </Label>
                <p className="text-[11px] text-slate-500">{t("cal_include_details_desc")}</p>
              </div>
            </div>
            <Switch
              id="cal-include-details"
              checked={includeDetails}
              onCheckedChange={setIncludeDetails}
              data-testid="cal-include-details-switch"
            />
          </div>

          {/* Dynamic Event Summary */}
          {selectedCount === 0 ? (
            <Alert variant="warning" size="slim">
              <AlertTriangle className="h-4 w-4" />
              <span className="text-xs font-medium">{t("cal_empty_warning")}</span>
            </Alert>
          ) : (
            <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 px-3.5 py-2.5 text-xs font-semibold text-blue-950 tabular-nums">
              {t("cal_summary_count").replace("{count}", String(selectedCount))}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="pillPrimary"
            disabled={selectedCount === 0}
            onClick={handleDownload}
            className="w-full sm:w-auto gap-1.5"
            data-testid="cal-download-btn"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t("cal_download_btn")}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
