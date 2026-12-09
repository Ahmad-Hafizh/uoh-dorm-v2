"use client";

import { useState } from "react";
import { CalendarPlus, Download } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/context/I18nContext";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  type AcademicCalendarCategoryValue,
} from "@/lib/calendar/calendar-validation";
import type { AcademicCalendarEventDto } from "@/lib/server/calendar";
import { downloadAcademicCalendarIcs } from "@/lib/schedule/ics";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_LABEL_KEY, CATEGORY_STYLE } from "../_lib/calendar-ui";

interface CalendarExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: readonly AcademicCalendarEventDto[];
  academicYear?: string | null;
}

export function CalendarExportModal({
  open,
  onOpenChange,
  events,
  academicYear,
}: CalendarExportModalProps) {
  const { t, lang, dir } = useI18n();
  const [selectedCategories, setSelectedCategories] = useState<Set<AcademicCalendarCategoryValue>>(
    () => new Set(ACADEMIC_CALENDAR_CATEGORIES),
  );
  const [reminder, setReminder] = useState<"none" | "1" | "3">("1");

  const toggleCategory = (cat: AcademicCalendarCategoryValue) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const matchingEvents = events.filter((ev) => selectedCategories.has(ev.category));

  const handleDownload = () => {
    if (matchingEvents.length === 0) {
      toast.error(t("cal_ics_no_matching"));
      return;
    }

    const enableAlarm = reminder !== "none";
    const reminderDays = reminder === "3" ? [3] : reminder === "1" ? [1] : [];

    const count = downloadAcademicCalendarIcs(
      matchingEvents.map((ev) => ({
        id: ev.id,
        academicYear: ev.academicYear,
        category: ev.category,
        titleEn: ev.titleEn,
        titleAr: ev.titleAr,
        descriptionEn: ev.descriptionEn,
        descriptionAr: ev.descriptionAr,
        location: ev.location,
        startDate: ev.startDate,
        endDate: ev.endDate,
        resumeDate: ev.resumeDate,
        hijriLabel: lang === "ar" ? ev.hijriRangeAr : ev.hijriRangeEn,
        updatedAt: ev.updatedAt,
      })),
      {
        academicYear: academicYear || undefined,
        lang,
        enableAlarm,
        reminderDays,
      },
    );

    toast.success(t("cal_ics_exported_toast").replace("{count}", String(count)));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" data-testid="calendar-export-modal">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-50 text-primary">
              <CalendarPlus className="h-4.5 w-4.5" />
            </div>
            <div className="text-start">
              <DialogTitle className="type-section-title font-bold text-slate-900">
                {t("cal_ics_title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {t("cal_ics_desc")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-2">
            <p className="type-label font-semibold text-slate-700">
              {t("cal_ics_categories_label")}
            </p>
            <div className="space-y-2">
              {ACADEMIC_CALENDAR_CATEGORIES.map((cat) => {
                const checked = selectedCategories.has(cat);
                const count = events.filter((e) => e.category === cat).length;
                return (
                  <label
                    key={cat}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 cursor-pointer hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleCategory(cat)}
                        data-testid={`ics-cat-${cat.toLowerCase()}`}
                      />
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${CATEGORY_STYLE[cat].dot}`}
                      />
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {t(CATEGORY_LABEL_KEY[cat])}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {count}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="type-label font-semibold text-slate-700 block">
              {t("cal_ics_reminder_label")}
            </label>
            <Select value={reminder} onValueChange={(v) => setReminder(v as "none" | "1" | "3")} dir={dir}>
              <SelectTrigger className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir={dir}>
                <SelectItem value="none">{t("cal_ics_rem_none")}</SelectItem>
                <SelectItem value="1">{t("cal_ics_rem_1d")}</SelectItem>
                <SelectItem value="3">{t("cal_ics_rem_3d")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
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
            onClick={handleDownload}
            disabled={matchingEvents.length === 0}
            className="w-full sm:w-auto gap-1.5"
            data-testid="calendar-ics-download-btn"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {t("cal_ics_download_btn")} ({matchingEvents.length})
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
