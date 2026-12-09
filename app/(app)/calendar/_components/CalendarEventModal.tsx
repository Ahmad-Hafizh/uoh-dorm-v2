"use client";

import { useState } from "react";
import axios from "axios";
import { Loader2, Palmtree } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import {
  ACADEMIC_CALENDAR_CATEGORIES,
  CALENDAR_TRANSPORT_ACTIONS,
  computeNextSaudiAcademicDay,
  isSafeActionUrl,
  type AcademicCalendarCategoryValue,
  type CalendarTransportActionValue,
} from "@/lib/calendar/calendar-validation";
import type { AcademicCalendarEventDto } from "@/lib/server/calendar";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORY_LABEL_KEY,
  formatResumeDayShort,
  TRANSPORT_ACTION_LABEL_KEY,
} from "../_lib/calendar-ui";

interface TermOption {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
}

interface FormOption {
  id: string;
  title: string;
  draft?: boolean;
}

interface CalendarEventModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEvent: AcademicCalendarEventDto | null;
  defaultAcademicYear: string;
  terms: readonly TermOption[];
  forms: readonly FormOption[];
  onSaved: () => void | Promise<void>;
}

const NONE_SENTINEL = "__none__";

export function CalendarEventModal({
  open,
  onOpenChange,
  editingEvent,
  defaultAcademicYear,
  terms,
  forms,
  onSaved,
}: CalendarEventModalProps) {
  const { t, lang, dir } = useI18n();
  const isEditing = Boolean(editingEvent);

  const [academicYear, setAcademicYear] = useState(
    editingEvent?.academicYear ?? (defaultAcademicYear || "1448"),
  );
  const [termId, setTermId] = useState<string>(editingEvent?.termId ?? NONE_SENTINEL);
  const [category, setCategory] = useState<AcademicCalendarCategoryValue>(
    editingEvent?.category ?? "MILESTONE",
  );
  const [titleEn, setTitleEn] = useState(editingEvent?.titleEn ?? "");
  const [titleAr, setTitleAr] = useState(editingEvent?.titleAr ?? "");
  const [descriptionEn, setDescriptionEn] = useState(editingEvent?.descriptionEn ?? "");
  const [descriptionAr, setDescriptionAr] = useState(editingEvent?.descriptionAr ?? "");
  const [startDate, setStartDate] = useState(editingEvent?.startDate ?? "");
  const [endDate, setEndDate] = useState(editingEvent?.endDate ?? "");
  const [endDateTouched, setEndDateTouched] = useState(
    Boolean(editingEvent && editingEvent.endDate !== editingEvent.startDate),
  );
  const [resumeDate, setResumeDate] = useState(editingEvent?.resumeDate ?? "");
  const [location, setLocation] = useState(editingEvent?.location ?? "");
  const [suggestedTransportAction, setSuggestedTransportAction] =
    useState<CalendarTransportActionValue>(editingEvent?.suggestedTransportAction ?? "NONE");
  const [linkedFormId, setLinkedFormId] = useState<string>(
    editingEvent?.linkedFormId ?? NONE_SENTINEL,
  );
  const [actionUrl, setActionUrl] = useState(editingEvent?.actionUrl ?? "");
  const [actionLabelEn, setActionLabelEn] = useState(editingEvent?.actionLabelEn ?? "");
  const [actionLabelAr, setActionLabelAr] = useState(editingEvent?.actionLabelAr ?? "");
  const [isPublished, setIsPublished] = useState(editingEvent?.isPublished ?? true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (!endDateTouched || !endDate || endDate < val) {
      setEndDate(val);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!academicYear.trim() || !titleEn.trim() || !titleAr.trim() || !startDate) {
      setFormError("Please complete all required fields.");
      return;
    }
    const effectiveEnd = endDate || startDate;
    if (effectiveEnd < startDate) {
      setFormError("End date must be on or after start date.");
      return;
    }
    if (resumeDate && resumeDate < effectiveEnd) {
      setFormError("Classes resume date must be on or after end date.");
      return;
    }
    if (actionUrl.trim() && !isSafeActionUrl(actionUrl.trim())) {
      setFormError("Action URL must start with '/' or 'https://'.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        academicYear: academicYear.trim(),
        termId: termId === NONE_SENTINEL ? null : termId,
        category,
        titleEn: titleEn.trim(),
        titleAr: titleAr.trim(),
        descriptionEn: descriptionEn.trim() || null,
        descriptionAr: descriptionAr.trim() || null,
        startDate,
        endDate: effectiveEnd,
        resumeDate: resumeDate.trim() || null,
        location: location.trim() || null,
        suggestedTransportAction,
        linkedFormId: linkedFormId === NONE_SENTINEL ? null : linkedFormId,
        actionUrl: actionUrl.trim() || null,
        actionLabelEn: actionLabelEn.trim() || null,
        actionLabelAr: actionLabelAr.trim() || null,
        isPublished,
      };

      if (editingEvent) {
        await api.patch(`/calendar/${encodeURIComponent(editingEvent.id)}`, payload);
        toast.success(t("cal_updated_toast"));
      } else {
        await api.post("/calendar", payload);
        toast.success(t("cal_saved_toast"));
      }

      onOpenChange(false);
      await onSaved();
    } catch (err) {
      const msg = formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined);
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent size="lg" data-testid="calendar-event-modal">
        <DialogHeader>
          <DialogTitle className="type-section-title font-bold text-slate-900 text-start">
            {isEditing ? t("cal_modal_edit_title") : t("cal_modal_add_title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 text-start">
            {t("cal_modal_desc")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 text-start">
              {formError}
            </div>
          )}

          {/* Row 1: Academic Year, Category, Optional Term */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_year")} *
              </label>
              <Input
                dir="ltr"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="1448"
                required
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
              />
            </div>

            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_category")} *
              </label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as AcademicCalendarCategoryValue)}
                dir={dir}
              >
                <SelectTrigger className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {ACADEMIC_CALENDAR_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {t(CATEGORY_LABEL_KEY[cat])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_term")}
              </label>
              <Select value={termId} onValueChange={setTermId} dir={dir}>
                <SelectTrigger className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value={NONE_SENTINEL}>{t("cal_field_term_none")}</SelectItem>
                  {terms.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {lang === "ar" ? term.nameAr : term.nameEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 2: Titles EN / AR */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_title_en")} *
              </label>
              <Input
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                required
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
              />
            </div>
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_title_ar")} *
              </label>
              <Input
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                required
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
              />
            </div>
          </div>

          {/* Row 3: Dates */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_start_date")} *
              </label>
              <Input
                type="date"
                dir="ltr"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                required
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9"
              />
            </div>
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_end_date")} *
              </label>
              <Input
                type="date"
                dir="ltr"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setEndDateTouched(true);
                }}
                required
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9"
              />
            </div>
          </div>

          {/* Highlighted Resume Date for HOLIDAY / ENABLE_BREAK_MODE */}
          {(category === "HOLIDAY" || suggestedTransportAction === "ENABLE_BREAK_MODE") && (() => {
            const effectiveEndForPreview = endDate || startDate;
            const autoResumeIso =
              effectiveEndForPreview && /^\d{4}-\d{2}-\d{2}$/.test(effectiveEndForPreview)
                ? computeNextSaudiAcademicDay(effectiveEndForPreview)
                : null;
            const helperText = autoResumeIso
              ? t("cal_field_resume_hint_auto").replace(
                  "{date}",
                  formatResumeDayShort(autoResumeIso, lang),
                )
              : t("cal_field_resume_hint");

            return (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-1.5">
                <label className="type-label font-semibold text-emerald-900 flex items-center gap-1.5">
                  <Palmtree className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t("cal_field_resume_date")}</span>
                </label>
                <Input
                  type="date"
                  dir="ltr"
                  value={resumeDate}
                  min={endDate || startDate || undefined}
                  onChange={(e) => setResumeDate(e.target.value)}
                  className="rounded-lg bg-white text-base sm:text-sm min-h-10 sm:h-9"
                />
                <p className="type-meta text-emerald-800/80">{helperText}</p>
              </div>
            );
          })()}

          {/* Row 4: Descriptions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_desc_en")}
              </label>
              <Textarea
                dir="ltr"
                rows={2}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="rounded-lg text-base sm:text-sm text-start"
              />
            </div>
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_desc_ar")}
              </label>
              <Textarea
                dir="rtl"
                rows={2}
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="rounded-lg text-base sm:text-sm text-start"
              />
            </div>
          </div>

          {/* Row 5: Location & Transport Action */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_location")}
              </label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9"
              />
            </div>
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_transport_action")}
              </label>
              <Select
                value={suggestedTransportAction}
                onValueChange={(v) =>
                  setSuggestedTransportAction(v as CalendarTransportActionValue)
                }
                dir={dir}
              >
                <SelectTrigger className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {CALENDAR_TRANSPORT_ACTIONS.map((act) => (
                    <SelectItem key={act} value={act}>
                      {t(TRANSPORT_ACTION_LABEL_KEY[act])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 6: Linked Form & Optional Action URL */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_linked_form")}
              </label>
              <Select value={linkedFormId} onValueChange={setLinkedFormId} dir={dir}>
                <SelectTrigger className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value={NONE_SENTINEL}>{t("cal_field_linked_form_none")}</SelectItem>
                  {forms.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="type-label font-semibold text-slate-700 block">
                {t("cal_field_action_url")}
              </label>
              <Input
                dir="ltr"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                placeholder="/forms or https://www.uoh.edu.sa"
                className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
              />
            </div>
          </div>

          {actionUrl.trim().length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="type-label font-semibold text-slate-700 block">
                  {t("cal_field_action_label_en")}
                </label>
                <Input
                  dir="ltr"
                  value={actionLabelEn}
                  onChange={(e) => setActionLabelEn(e.target.value)}
                  className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
                />
              </div>
              <div className="space-y-1">
                <label className="type-label font-semibold text-slate-700 block">
                  {t("cal_field_action_label_ar")}
                </label>
                <Input
                  dir="rtl"
                  value={actionLabelAr}
                  onChange={(e) => setActionLabelAr(e.target.value)}
                  className="rounded-lg text-base sm:text-sm min-h-10 sm:h-9 text-start"
                />
              </div>
            </div>
          )}

          {/* Published Toggle */}
          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 cursor-pointer">
            <Checkbox
              checked={isPublished}
              onCheckedChange={(v) => setIsPublished(v === true)}
            />
            <span className="text-sm font-medium text-slate-800">{t("cal_field_published")}</span>
          </label>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
              className="w-full sm:w-auto"
            >
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="pillPrimary"
              disabled={saving}
              className="w-full sm:w-auto gap-1.5"
              data-testid="calendar-event-save-btn"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t("save")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
