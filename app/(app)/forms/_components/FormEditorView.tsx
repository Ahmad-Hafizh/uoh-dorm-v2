"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { hasChoices, type FormField } from "@/lib/forms/fields";
import { DEFAULT_RADIUS, MAX_RADIUS, MIN_RADIUS } from "@/lib/forms/geo";
import { formStatus } from "@/lib/forms/schedule";
import type { AdminFormDto } from "../_lib/types";
import { toDatetimeLocal } from "../_lib/utils";
import { MapPicker, type LatLng } from "./MapPicker";
import { LocationDialog } from "./LocationDialog";
import { FieldBuilder } from "./FieldBuilder";
import { FormPreviewCard } from "./FormPreviewCard";
import { ShareQrDialog } from "./ShareQrDialog";
import { FormStatusBadge } from "./FormPrimitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Megaphone,
  Pencil,
  SlidersHorizontal,
  Smartphone,
  Users,
} from "lucide-react";

type AnnounceCategory = AdminFormDto["announceCategory"];
const ANNOUNCE_CATEGORIES: AnnounceCategory[] = [
  "GENERAL",
  "URGENT",
  "TRANSPORT",
  "IMMIGRATION",
  "EVENT",
];

export function FormEditorView({ initial }: { initial: AdminFormDto | null }) {
  const router = useRouter();
  const { t, lang } = useI18n();
  const isNew = !initial;
  const [form, setForm] = useState<AdminFormDto | null>(initial);
  const locked = Boolean(form && !form.draft);
  const status = form ? formStatus(form) : "draft";

  const [title, setTitle] = useState(form?.title ?? "");
  const [description, setDescription] = useState(form?.description ?? "");
  const [useLocation, setUseLocation] = useState(form?.useLocation ?? true);
  const [point, setPoint] = useState<LatLng | null>(
    form && form.latitude !== null && form.longitude !== null
      ? { latitude: form.latitude, longitude: form.longitude }
      : null,
  );
  const [radius, setRadius] = useState(form?.radius ?? DEFAULT_RADIUS);
  const [timeEnabled, setTimeEnabled] = useState(Boolean(form?.opensAt || form?.closesAt));
  const [opensAt, setOpensAt] = useState(toDatetimeLocal(form?.opensAt));
  const [closesAt, setClosesAt] = useState(toDatetimeLocal(form?.closesAt));
  const [onePerDevice, setOnePerDevice] = useState(form?.onePerDevice ?? true);
  const [maxResponsesEnabled, setMaxResponsesEnabled] = useState(form?.maxResponses != null);
  const [maxResponsesInput, setMaxResponsesInput] = useState(
    form?.maxResponses != null ? String(form.maxResponses) : "",
  );
  const [autoAnnounce, setAutoAnnounce] = useState(form?.autoAnnounce ?? true);
  const [announceCategory, setAnnounceCategory] = useState<AnnounceCategory>(
    form?.announceCategory ?? "GENERAL",
  );
  const [allowEditResponse, setAllowEditResponse] = useState(
    form?.useLocation ? false : (form?.allowEditResponse ?? false),
  );
  const [fields, setFields] = useState<FormField[]>(form?.fields ?? []);
  const [editorTab, setEditorTab] = useState<"build" | "preview">("build");

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [togglingClose, setTogglingClose] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const [confirmPublish, setConfirmPublish] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [locationDialog, setLocationDialog] = useState<"menu" | "map" | null>(null);
  const [enableAfterPick, setEnableAfterPick] = useState(false);

  function validateDraft(): boolean {
    if (!title.trim()) {
      toast.error(t("form_field_required_err"));
      return false;
    }
    if (useLocation && !point) {
      toast.error(t("form_need_point"));
      return false;
    }
    if (!Number.isInteger(radius) || radius < MIN_RADIUS || radius > MAX_RADIUS) {
      toast.error(`Radius must be between ${MIN_RADIUS} and ${MAX_RADIUS} m`);
      return false;
    }
    if (timeEnabled && opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) {
      toast.error(t("form_hours_invalid"));
      return false;
    }
    if (maxResponsesEnabled) {
      const parsedMax = Number(maxResponsesInput);
      if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 100_000) {
        toast.error(
          lang === "ar"
            ? "الحد الأقصى للردود يجب أن يكون رقماً صحيحاً أكبر من 0"
            : "Response limit must be a whole number of at least 1",
        );
        return false;
      }
    }
    for (const f of fields) {
      if (!f.label.trim()) {
        toast.error(t("form_field_required_err"));
        return false;
      }
      if (hasChoices(f.type)) {
        const cleaned = (f.options ?? []).map((o) => o.trim()).filter(Boolean);
        const lower = new Set(cleaned.map((o) => o.toLocaleLowerCase()));
        if (!cleaned.length || lower.size !== cleaned.length) {
          toast.error(t("form_choices_invalid"));
          return false;
        }
      }
    }
    return true;
  }

  async function saveDraft(): Promise<AdminFormDto | null> {
    if (!validateDraft()) return null;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      useLocation,
      latitude: point?.latitude ?? null,
      longitude: point?.longitude ?? null,
      radius,
      opensAt: timeEnabled && opensAt ? new Date(opensAt).toISOString() : null,
      closesAt: timeEnabled && closesAt ? new Date(closesAt).toISOString() : null,
      onePerDevice,
      maxResponses: maxResponsesEnabled ? Number(maxResponsesInput) : null,
      autoAnnounce,
      announceCategory,
      allowEditResponse: useLocation ? false : allowEditResponse,
      fields: fields.map((f) => ({
        ...f,
        label: f.label.trim(),
        options: hasChoices(f.type)
          ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
          : undefined,
      })),
    };

    if (isNew || !form) {
      const { data } = await api.post<AdminFormDto>("/forms", payload);
      setForm(data);
      return data;
    }
    const { data } = await api.patch<AdminFormDto>(`/forms/${encodeURIComponent(form.id)}`, payload);
    setForm(data);
    return data;
  }

  async function onSaveClick(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveDraft();
      if (!saved) return;
      toast.success(t("form_draft_saved"));
      if (isNew) router.replace(`/forms/${saved.id}`);
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setSaving(false);
    }
  }

  async function onConfirmPublish() {
    setPublishing(true);
    try {
      const saved = await saveDraft();
      if (!saved) return;
      await api.post(`/forms/${encodeURIComponent(saved.id)}/publish`, {});
      const { data } = await api.get<AdminFormDto>(`/forms/${encodeURIComponent(saved.id)}`);
      setForm(data);
      setConfirmPublish(false);
      toast.success(t("form_published_toast"));
      if (isNew) router.replace(`/forms/${saved.id}`);
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setPublishing(false);
    }
  }

  async function handleLocationToggle(nextOn: boolean) {
    if (!locked) {
      setUseLocation(nextOn);
      if (nextOn) setAllowEditResponse(false);
      if (nextOn && !point) setLocationDialog("menu");
      return;
    }
    if (!form) return;
    if (nextOn && !point) {
      setEnableAfterPick(true);
      setLocationDialog("menu");
      return;
    }
    setSavingLocation(true);
    try {
      await api.post(`/forms/${encodeURIComponent(form.id)}/location-settings`, {
        useLocation: nextOn,
      });
      setUseLocation(nextOn);
      if (nextOn) setAllowEditResponse(false);
      const { data } = await api.get<AdminFormDto>(`/forms/${encodeURIComponent(form.id)}`);
      setForm(data);
      toast.success(t("form_location_saved"));
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setSavingLocation(false);
    }
  }

  async function handleLocationConfirmed(nextPoint: LatLng, nextRadius: number) {
    setLocationDialog(null);
    setPoint(nextPoint);
    setRadius(nextRadius);
    if (!locked || !form) {
      if (enableAfterPick) {
        setUseLocation(true);
        setEnableAfterPick(false);
      }
      return;
    }
    setSavingLocation(true);
    try {
      await api.post(`/forms/${encodeURIComponent(form.id)}/location-settings`, {
        latitude: nextPoint.latitude,
        longitude: nextPoint.longitude,
        radius: nextRadius,
        ...(enableAfterPick ? { useLocation: true } : {}),
      });
      if (enableAfterPick) {
        setUseLocation(true);
        setEnableAfterPick(false);
      }
      const { data } = await api.get<AdminFormDto>(`/forms/${encodeURIComponent(form.id)}`);
      setForm(data);
      toast.success(t("form_location_saved"));
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setSavingLocation(false);
    }
  }

  async function toggleClosed(closed: boolean) {
    if (!form) return;
    setTogglingClose(true);
    try {
      await api.post(`/forms/${encodeURIComponent(form.id)}/close`, { closed });
      const { data } = await api.get<AdminFormDto>(`/forms/${encodeURIComponent(form.id)}`);
      setForm(data);
      setOpensAt(toDatetimeLocal(data.opensAt));
      setClosesAt(toDatetimeLocal(data.closesAt));
      setTimeEnabled(Boolean(data.opensAt || data.closesAt));
      toast.success(closed ? t("form_closed_toast") : t("form_reopened_toast"));
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setTogglingClose(false);
    }
  }

  async function duplicateForm() {
    if (!form) return;
    setDuplicating(true);
    try {
      const { data } = await api.post<AdminFormDto>(`/forms/${encodeURIComponent(form.id)}/duplicate`, {});
      toast.success(t("form_duplicated_toast"));
      router.push(`/forms/${data.id}`);
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Back arrow + Title + Inline pill actions */}
      <div className="space-y-3">
        <Link
          href="/forms"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.06)] hover:bg-slate-50"
          aria-label={t("form_back_to_forms")}
        >
          <ArrowLeft className="h-4 w-4 rtl-flip" />
        </Link>

        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#242427]">
          {isNew ? t("new_form") : form?.title}
        </h1>

        {form && (
          <div className="flex flex-wrap items-center gap-2.5">
            <FormStatusBadge status={status} />
            <Link
              href={`/forms/${form.id}/responses`}
              className="inline-flex min-h-8 items-center rounded-full border border-[#0864fc] px-4 text-[13px] font-medium text-[#0864fc] hover:bg-[#0864fc]/5"
            >
              {t("view_responses")} ({form.submissionCount})
            </Link>
            <button
              type="button"
              disabled={status === "closed"}
              onClick={() => setShareOpen(true)}
              className="inline-flex min-h-8 items-center rounded-full bg-[#0864fc] px-4 text-[13px] font-medium text-white hover:bg-[#0864fc]/90 disabled:bg-[#0864fc]/25 disabled:cursor-not-allowed"
            >
              {t("form_share_native")}
            </button>
          </div>
        )}
      </div>

      {/* Published / Closed Banner matching UOH Form */}
      {locked && form && (
        <section
          className={`grid gap-4 rounded-[18px] p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center ${
            status === "closed" ? "bg-[#fff0f0]" : "bg-[#eaf2ff]"
          }`}
        >
          <div className="space-y-1">
            <strong
              className={`text-sm font-bold block ${
                status === "closed" ? "text-[#a83340]" : "text-[#003b9e]"
              }`}
            >
              {status === "closed" ? t("form_closed_banner_title") : t("form_locked_title")}
            </strong>
            <p
              className={`text-[13px] m-0 max-w-[68ch] ${
                status === "closed" ? "text-[#a83340]/80" : "text-[#003b9e]/80"
              }`}
            >
              {status === "closed" ? t("form_closed_banner_desc") : t("form_locked_desc")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {status === "closed" ? (
              <button
                type="button"
                disabled={togglingClose}
                onClick={() => toggleClosed(false)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-5 text-sm font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {togglingClose && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("form_reopen")}
              </button>
            ) : (
              <button
                type="button"
                disabled={togglingClose}
                onClick={() => toggleClosed(true)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#d25561] hover:bg-[#fff0f0] disabled:opacity-50"
              >
                {togglingClose && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("form_close_now")}
              </button>
            )}
            <button
              type="button"
              disabled={duplicating}
              onClick={duplicateForm}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-white px-5 text-sm font-semibold text-[#003b9e] hover:bg-[#003b9e]/5 disabled:opacity-50"
            >
              {duplicating && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("form_duplicate")}
            </button>
          </div>
        </section>
      )}

      {/* Build / Preview Tab Switcher */}
      <div
        role="tablist"
        aria-label={t("forms")}
        className="inline-flex items-center gap-1 rounded-full bg-[#efeff0] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={editorTab === "build"}
          onClick={() => setEditorTab("build")}
          data-testid="form-editor-tab-build"
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all ${
            editorTab === "build"
              ? "bg-white text-[#242427] shadow-[0_1px_3px_rgba(0,0,0,.08)]"
              : "text-[#77777f] hover:text-[#242427]"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{t("form_tab_build")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={editorTab === "preview"}
          onClick={() => setEditorTab("preview")}
          data-testid="form-editor-tab-preview"
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all ${
            editorTab === "preview"
              ? "bg-white text-[#242427] shadow-[0_1px_3px_rgba(0,0,0,.08)]"
              : "text-[#77777f] hover:text-[#242427]"
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{t("form_tab_preview")}</span>
        </button>
      </div>

      {editorTab === "preview" ? (
        <FormPreviewCard
          title={title}
          description={description}
          fields={fields}
          useLocation={useLocation}
          radius={radius}
          maxResponses={
            maxResponsesEnabled && Number.isInteger(Number(maxResponsesInput)) && Number(maxResponsesInput) > 0
              ? Number(maxResponsesInput)
              : null
          }
        />
      ) : (
      /* 2-Column Layout matching UOH Form desktop */
      <form
        onSubmit={onSaveClick}
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10"
      >
        {/* Main Column: Title, Description, Questions, Save/Publish */}
        <div className="space-y-6 min-w-0">
          <div className="grid gap-2">
            <label htmlFor="form-title" className="text-[13px] font-semibold text-[#737373]">
              {t("form_title")}
            </label>
            <input
              id="form-title"
              required
              disabled={locked}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === "ar"
                  ? "مثال: حضور اللقاء الأسبوعي للسكن"
                  : "e.g. Weekly Dorm Assembly Attendance"
              }
              className="w-full min-h-12 rounded-xl border-[1.5px] border-transparent bg-white px-4 text-base font-medium text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] focus:border-[#0864fc] focus:outline-none disabled:opacity-75"
            />
          </div>

          <div className="grid gap-2">
            <label htmlFor="form-desc" className="text-[13px] font-semibold text-[#737373]">
              {t("form_description")}
            </label>
            <textarea
              id="form-desc"
              disabled={locked}
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-transparent bg-white px-4 py-3 text-sm font-medium text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] focus:border-[#0864fc] focus:outline-none disabled:opacity-75"
            />
          </div>

          <FieldBuilder fields={fields} onChange={setFields} locked={locked} />

          {!locked && (
            <div className="grid gap-3 pt-2">
              <button
                type="submit"
                disabled={saving || publishing}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#003b9e] bg-transparent text-[15px] font-semibold text-[#003b9e] hover:bg-[#003b9e]/5 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {lang === "ar" ? "حفظ كمسودة" : "Save as a draft"}
              </button>
              <button
                type="button"
                disabled={saving || publishing}
                onClick={() => {
                  if (validateDraft()) setConfirmPublish(true);
                }}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] text-[15px] font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("form_publish")}
              </button>
            </div>
          )}
        </div>

        {/* Verification Column (400px) */}
        <div className="space-y-4">
          <div className="text-[13px] font-semibold text-[#737373]">
            {lang === "ar" ? "التحقق" : "Verification"}
          </div>

          {/* 1. Location Verification Card */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {t("form_location_check")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={useLocation ? "" : "text-[#77777f]"}>
                  {useLocation ? t("form_active") : lang === "ar" ? "غير مفعّل" : "Inactive"}
                </span>
                <Switch
                  checked={useLocation}
                  disabled={savingLocation}
                  onCheckedChange={handleLocationToggle}
                />
              </div>
            </div>

            {useLocation ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  {point ? (
                    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[13px] m-0">
                      <dt className="text-[#77777f]">{t("latitude")}</dt>
                      <dd dir="ltr" className="font-medium tabular-nums text-[#242427] m-0">
                        {point.latitude.toFixed(6)}
                      </dd>
                      <dt className="text-[#77777f]">{t("longitude")}</dt>
                      <dd dir="ltr" className="font-medium tabular-nums text-[#242427] m-0">
                        {point.longitude.toFixed(6)}
                      </dd>
                      <dt className="text-[#77777f]">{t("radius_meters")}</dt>
                      <dd className="font-medium tabular-nums text-[#242427] m-0">
                        {radius} {lang === "ar" ? "م" : "m"}
                      </dd>
                    </dl>
                  ) : (
                    <p className="text-xs text-[#77777f] m-0">{t("form_need_point")}</p>
                  )}

                  <button
                    type="button"
                    disabled={savingLocation}
                    onClick={() => setLocationDialog("menu")}
                    className="inline-flex min-h-8 shrink-0 items-center justify-center rounded-full bg-[#0864fc] px-4 text-[13px] font-medium text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
                  >
                    {point ? t("edit") : lang === "ar" ? "تحديد" : "Set"}
                  </button>
                </div>

                <div
                  onClick={() => setLocationDialog("map")}
                  className="cursor-pointer rounded-xl overflow-hidden"
                >
                  <MapPicker point={point} radius={radius} interactive={false} className="h-44" />
                </div>

                {locked && (
                  <p className="text-[11px] text-[#0864fc] m-0">
                    {lang === "ar"
                      ? "يمكن تغيير التحقق من الموقع والنطاق ونقطة الخريطة حتى بعد النشر."
                      : "Location check, radius, and map point can still be adjusted live after publishing."}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#77777f] m-0">{t("form_location_off_desc")}</p>
            )}
          </div>

          {/* 2. Time Check Card */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {lang === "ar" ? "التحقق بالوقت" : "Time check"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={timeEnabled ? "" : "text-[#77777f]"}>
                  {timeEnabled ? t("form_active") : lang === "ar" ? "غير مفعّل" : "Inactive"}
                </span>
                <Switch
                  disabled={locked}
                  checked={timeEnabled}
                  onCheckedChange={(on) => {
                    setTimeEnabled(on);
                    if (!on) {
                      setOpensAt("");
                      setClosesAt("");
                    }
                  }}
                />
              </div>
            </div>

            {timeEnabled ? (
              <div className="grid gap-3 pt-1">
                <label className="grid gap-1 text-xs font-semibold text-[#737373]">
                  {t("form_opens_at")}
                  <input
                    type="datetime-local"
                    disabled={locked}
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                    className="min-h-10 rounded-xl bg-[#f7f7f7] px-3 text-xs text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none disabled:opacity-70"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[#737373]">
                  {t("form_closes_at")}
                  <input
                    type="datetime-local"
                    disabled={locked}
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                    className="min-h-10 rounded-xl bg-[#f7f7f7] px-3 text-xs text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none disabled:opacity-70"
                  />
                </label>
              </div>
            ) : (
              <p className="text-xs text-[#77777f] m-0">
                {lang === "ar" ? "يمكن التسجيل في أي وقت." : "Submissions are accepted at any time."}
              </p>
            )}
          </div>

          {/* 3. One Per Device Card */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {t("form_one_per_device")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={onePerDevice ? "" : "text-[#77777f]"}>
                  {onePerDevice ? t("form_active") : lang === "ar" ? "غير مفعّل" : "Inactive"}
                </span>
                <Switch
                  disabled={locked}
                  checked={onePerDevice}
                  onCheckedChange={setOnePerDevice}
                />
              </div>
            </div>
            <p className="text-xs text-[#77777f] m-0">{t("form_one_per_device_desc")}</p>
          </div>

          {/* 4. Max Responses Quota Card */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {t("form_max_responses")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={maxResponsesEnabled ? "" : "text-[#77777f]"}>
                  {maxResponsesEnabled ? t("form_active") : lang === "ar" ? "غير مفعّل" : "Inactive"}
                </span>
                <Switch
                  disabled={locked}
                  checked={maxResponsesEnabled}
                  onCheckedChange={(on) => {
                    setMaxResponsesEnabled(on);
                    if (!on) setMaxResponsesInput("");
                    else if (!maxResponsesInput) setMaxResponsesInput("50");
                  }}
                />
              </div>
            </div>
            {maxResponsesEnabled ? (
              <input
                type="number"
                min={1}
                max={100000}
                step={1}
                disabled={locked}
                value={maxResponsesInput}
                onChange={(e) => setMaxResponsesInput(e.target.value)}
                placeholder={t("form_max_responses_placeholder")}
                data-testid="form-max-responses-input"
                className="w-full min-h-10 rounded-xl bg-[#f7f7f7] px-3 text-sm font-mono text-[#242427] border border-transparent focus:border-[#0864fc] focus:outline-none disabled:opacity-70"
              />
            ) : (
              <p className="text-xs text-[#77777f] m-0">{t("form_max_responses_desc")}</p>
            )}
          </div>

          {/* 5. Auto-Announce on Publish Card */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Megaphone className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {t("form_auto_announce")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={autoAnnounce ? "" : "text-[#77777f]"}>
                  {autoAnnounce ? t("form_active") : lang === "ar" ? "غير مفعّل" : "Inactive"}
                </span>
                <Switch
                  disabled={locked}
                  checked={autoAnnounce}
                  onCheckedChange={setAutoAnnounce}
                />
              </div>
            </div>
            <p className="text-xs text-[#77777f] m-0">{t("form_auto_announce_desc")}</p>
            {autoAnnounce && (
              <div className="grid gap-1 pt-0.5">
                <span className="text-xs font-semibold text-[#737373]">
                  {t("form_announce_category")}
                </span>
                <Select
                  disabled={locked}
                  value={announceCategory}
                  onValueChange={(v) => setAnnounceCategory(v as AnnounceCategory)}
                >
                  <SelectTrigger className="min-h-10 rounded-xl border-0 bg-[#f7f7f7] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ANNOUNCE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {t(`cat_${cat.toLowerCase()}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* 6. Allow Edit Response Card (forced off in GPS / attendance mode) */}
          <div className="rounded-[18px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Pencil className="h-5 w-5 text-[#242427] shrink-0" />
                <span className="text-[15px] font-semibold text-[#242427]">
                  {t("form_allow_edit_response")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#242427]">
                <span className={!useLocation && allowEditResponse ? "" : "text-[#77777f]"}>
                  {!useLocation && allowEditResponse
                    ? t("form_active")
                    : lang === "ar"
                      ? "غير مفعّل"
                      : "Inactive"}
                </span>
                <Switch
                  disabled={locked || useLocation}
                  checked={!useLocation && allowEditResponse}
                  onCheckedChange={setAllowEditResponse}
                  data-testid="form-allow-edit-switch"
                />
              </div>
            </div>
            <p className="text-xs text-[#77777f] m-0">
              {useLocation
                ? t("form_allow_edit_location_locked")
                : t("form_allow_edit_response_desc")}
            </p>
          </div>
        </div>
      </form>
      )}

      {locationDialog && (
        <LocationDialog
          start={locationDialog}
          initial={point}
          radius={radius}
          onConfirm={handleLocationConfirmed}
          onClose={() => {
            setLocationDialog(null);
            setEnableAfterPick(false);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title={t("form_publish_confirm_title")}
        description={t("form_publish_confirm_desc")}
        confirmLabel={t("form_publish")}
        cancelLabel={t("cancel")}
        variant="default"
        loading={publishing}
        onConfirm={onConfirmPublish}
      />

      {form && (
        <ShareQrDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          formId={form.id}
          title={form.title}
          draft={form.draft}
        />
      )}
    </div>
  );
}
