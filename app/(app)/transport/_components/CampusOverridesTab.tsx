"use client";

import axios from "axios";
import { useState } from "react";
import {
  Building2,
  Calendar,
  CloudLightning,
  Loader2,
  Megaphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { getRiyadhTodayIsoDate } from "@/lib/schedule/time";
import {
  CAMPUS_OVERRIDE_TYPES,
  type CampusOverrideTypeValue,
} from "@/lib/schedule/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { CampusDayOverrideDto } from "../../schedule/_lib/types";

interface CampusOverridesTabProps {
  termId: string | null;
  availableBuildings: string[];
  overrides: CampusDayOverrideDto[];
  defaultDate?: string;
  canManage?: boolean;
  onRefresh: () => Promise<void>;
}

export function CampusOverridesTab({
  termId,
  availableBuildings,
  overrides,
  defaultDate,
  canManage = false,
  onRefresh,
}: CampusOverridesTabProps) {
  const { t, lang, dir } = useI18n();

  const [date, setDate] = useState(() => defaultDate || getRiyadhTodayIsoDate());
  const [type, setType] = useState<CampusOverrideTypeValue>("ONLINE_ONLY");
  const [building, setBuilding] = useState<string>("");
  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [notes, setNotes] = useState("");
  const [publishAnnouncement, setPublishAnnouncement] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<CampusDayOverrideDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const applyWeatherPreset = () => {
    setType("ONLINE_ONLY");
    setBuilding("");
    setTitleEn(t("trans_ov_preset_title_en"));
    setTitleAr(t("trans_ov_preset_title_ar"));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date.trim() || !titleEn.trim() || !titleAr.trim()) {
      toast.error(t("trans_ov_required_fields_err"));
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/schedules/overrides", {
        termId: termId || null,
        date: date.trim(),
        type,
        building: building.trim() || null,
        titleEn: titleEn.trim(),
        titleAr: titleAr.trim(),
        notes: notes.trim() || null,
      });

      if (publishAnnouncement) {
        try {
          const scopeEn = building.trim() || "All Campus";
          const scopeAr = building.trim() || "جميع المباني";
          const bodyEn = [
            `Date: ${date.trim()} · Scope: ${scopeEn}`,
            titleEn.trim(),
            notes.trim() || null,
          ]
            .filter(Boolean)
            .join("\n\n");
          const bodyAr = [
            `التاريخ: ${date.trim()} · النطاق: ${scopeAr}`,
            titleAr.trim(),
            notes.trim() || null,
          ]
            .filter(Boolean)
            .join("\n\n");

          await api.post("/announcements", {
            title_en: titleEn.trim(),
            title_ar: titleAr.trim(),
            body_en: bodyEn,
            body_ar: bodyAr,
            category: "TRANSPORT",
            pinned: true,
            attachment_file_ids: [],
          });
          toast.success(t("trans_ov_created_with_ann_toast"));
        } catch {
          toast.warning(t("trans_ov_ann_failed_toast"));
        }
      } else {
        toast.success(t("trans_ov_created_toast"));
      }

      setTitleEn("");
      setTitleAr("");
      setNotes("");
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/schedules/overrides/${encodeURIComponent(deletingTarget.id)}`);
      toast.success(t("trans_ov_deleted_toast"));
      setDeletingTarget(null);
      await onRefresh();
    } catch (err) {
      toast.error(
        formatApiError(
          axios.isAxiosError(err)
            ? (err.response?.data as { detail?: string } | undefined)?.detail
            : undefined,
        ),
      );
    } finally {
      setDeleting(false);
    }
  };

  const todayIso = getRiyadhTodayIsoDate();

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" data-testid="campus-overrides-tab">
      {/* Create Override Form */}
      <section className="lg:col-span-5 rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t("trans_ov_form_title")}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t("trans_ov_form_desc")}</p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          variant="pillSecondary"
          disabled={!canManage}
          onClick={applyWeatherPreset}
          className="w-full justify-center gap-1.5 border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/80"
          data-testid="override-weather-preset-btn"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
          <span>{t("trans_ov_preset_weather")}</span>
        </Button>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="override-date" className="text-xs">
                {t("trans_ov_date_label")} <span className="text-rose-500">*</span>
              </Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  id="override-date"
                  type="date"
                  dir="ltr"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-9 ps-9 text-xs tabular-nums"
                  required
                  data-testid="override-date-input"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t("trans_ov_type_label")}</Label>
              <Select
                dir={dir}
                value={type}
                onValueChange={(v) => setType(v as CampusOverrideTypeValue)}
              >
                <SelectTrigger className="h-9 rounded-lg text-xs" data-testid="override-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CAMPUS_OVERRIDE_TYPES.map((val) => (
                    <SelectItem key={val} value={val}>
                      {val === "SUSPENDED"
                        ? t("trans_ov_type_suspended")
                        : t("trans_ov_type_online_only")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("trans_ov_scope_label")}</Label>
            <Select
              dir={dir}
              value={building || "__all__"}
              onValueChange={(v) => setBuilding(v === "__all__" ? "" : v)}
            >
              <SelectTrigger className="h-9 rounded-lg text-xs" data-testid="override-scope-select">
                <Building2 className="me-1.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">{t("trans_ov_scope_all")}</SelectItem>
                {availableBuildings.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="override-title-en" className="text-xs">
              {t("trans_ov_title_en_label")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="override-title-en"
              dir="ltr"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              maxLength={160}
              placeholder={t("trans_ov_preset_title_en")}
              required
              data-testid="override-title-en-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="override-title-ar" className="text-xs">
              {t("trans_ov_title_ar_label")} <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="override-title-ar"
              dir="rtl"
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              maxLength={160}
              placeholder={t("trans_ov_preset_title_ar")}
              required
              data-testid="override-title-ar-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="override-notes" className="text-xs">
              {t("trans_ov_notes_label")}
            </Label>
            <Textarea
              id="override-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder={t("trans_ov_notes_placeholder")}
              className="text-xs"
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2.5">
            <div className="flex items-start gap-2 min-w-0">
              <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-100 text-primary">
                <Megaphone className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <Label
                  htmlFor="override-publish-ann"
                  className="text-xs font-semibold text-slate-900 cursor-pointer"
                >
                  {t("trans_ov_publish_announcement")}
                </Label>
                <p className="text-[11px] text-slate-500">
                  {t("trans_ov_publish_announcement_desc")}
                </p>
              </div>
            </div>
            <Switch
              id="override-publish-ann"
              checked={publishAnnouncement}
              onCheckedChange={setPublishAnnouncement}
              data-testid="override-publish-announcement-switch"
            />
          </div>

          <Button
            type="submit"
            variant="pillPrimary"
            disabled={!canManage || submitting || !termId}
            className="w-full gap-1.5"
            data-testid="override-submit-btn"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudLightning className="h-3.5 w-3.5" />
            )}
            <span>{t("trans_ov_submit_btn")}</span>
          </Button>
        </form>
      </section>

      {/* Active & Upcoming Overrides List */}
      <section className="lg:col-span-7 rounded-[20px] border border-border bg-white p-4 sm:p-6 shadow-card space-y-4 text-start">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-slate-900">
            {t("trans_ov_list_title")} ({overrides.length})
          </h2>
        </div>

        {overrides.length === 0 ? (
          <EmptyState
            icon={CloudLightning}
            compact
            title={t("trans_ov_list_empty_title")}
            description={t("trans_ov_list_empty_desc")}
          />
        ) : (
          <div className="space-y-2.5">
            {overrides.map((ov) => {
              const isToday = ov.date === todayIso;
              const isPast = ov.date < todayIso;
              const primaryTitle = lang === "ar" ? ov.titleAr : ov.titleEn;
              const secondaryTitle = lang === "ar" ? ov.titleEn : ov.titleAr;
              return (
                <div
                  key={ov.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-border-subtle bg-slate-50/50 p-3.5"
                  data-testid={`campus-override-item-${ov.id}`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-mono font-bold text-slate-900 border border-slate-200 tabular-nums"
                      >
                        <Calendar className="h-3 w-3 text-primary" />
                        {ov.date}
                      </span>
                      {isToday && (
                        <StatusBadge tone="destructive" label={t("sched_ov_student_today_tag")} dot />
                      )}
                      <StatusBadge
                        tone={ov.type === "SUSPENDED" ? "destructive" : "warning"}
                        label={
                          ov.type === "SUSPENDED"
                            ? t("sched_ov_type_suspended")
                            : t("sched_ov_type_online_only")
                        }
                      />
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200">
                        <Building2 className="h-3 w-3 text-slate-400" />
                        <span>{ov.building ?? t("sched_ov_banner_all_campus")}</span>
                      </span>
                      {isPast && (
                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          {t("inactive")}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900">{primaryTitle}</p>
                    {secondaryTitle && secondaryTitle !== primaryTitle && (
                      <p className="text-xs text-slate-500">{secondaryTitle}</p>
                    )}
                    {ov.notes && <p className="text-xs text-slate-600">{ov.notes}</p>}
                  </div>

                  {canManage && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingTarget(ov)}
                      aria-label={t("delete")}
                      className="h-8 w-8 shrink-0 text-slate-400 hover:text-rose-600"
                      data-testid={`campus-override-delete-${ov.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(next) => !next && !deleting && setDeletingTarget(null)}
        title={t("trans_ov_delete_confirm_title")}
        description={t("trans_ov_delete_confirm_desc")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        variant="destructive"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
