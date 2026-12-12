"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { hasChoices, type FormField } from "@/lib/forms/fields";
import { DEFAULT_RADIUS, MAX_RADIUS, MIN_RADIUS } from "@/lib/forms/geo";
import { formStatus } from "@/lib/forms/schedule";
import type { AdminFormDto } from "../_lib/types";
import { toDatetimeLocal } from "../_lib/utils";
import type { LatLng } from "@/components/shared/MapPicker";
import { Skeleton } from "@/components/ui/skeleton";

const MapPicker = dynamic(
  () => import("@/components/shared/MapPicker").then((m) => m.MapPicker),
  {
    ssr: false,
    loading: () => <Skeleton className="h-44 w-full rounded-xl" />,
  },
);
import { LocationDialog } from "./LocationDialog";
import { FieldBuilder } from "./FieldBuilder";
import { FormPreviewCard } from "./FormPreviewCard";
import { ShareQrDialog } from "./ShareQrDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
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
import {
  Clock,
  Eye,
  Loader2,
  MapPin,
  Megaphone,
  Pencil,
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

const CATEGORY_DOT: Record<AnnounceCategory, string> = {
  GENERAL: "bg-slate-400",
  URGENT: "bg-rose-600",
  TRANSPORT: "bg-blue-600",
  IMMIGRATION: "bg-amber-500",
  EVENT: "bg-emerald-600",
};

export function FormEditorView({ initial }: { initial: AdminFormDto | null }) {
  const router = useRouter();
  const { t } = useI18n();
  const { hasScope } = useAuth();
  const canManageForms = hasScope("forms:manage");
  const isNew = !initial;
  const [form, setForm] = useState<AdminFormDto | null>(initial);
  const locked = !canManageForms || Boolean(form && !form.draft);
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
  const [isPreview, setIsPreview] = useState(false);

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
      toast.error(
        t("form_radius_invalid")
          .replace("{min}", String(MIN_RADIUS))
          .replace("{max}", String(MAX_RADIUS)),
      );
      return false;
    }
    if (timeEnabled && opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) {
      toast.error(t("form_hours_invalid"));
      return false;
    }
    if (maxResponsesEnabled) {
      const parsedMax = Number(maxResponsesInput);
      if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 100_000) {
        toast.error(t("form_max_responses_invalid"));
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

  async function handleSaveDraft() {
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

  async function onSaveClick(e: React.FormEvent) {
    e.preventDefault();
    await handleSaveDraft();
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
      const { data } = await api.post<AdminFormDto>(
        `/forms/${encodeURIComponent(form.id)}/duplicate`,
        {},
      );
      toast.success(t("form_duplicated_toast"));
      router.push(`/forms/${data.id}`);
    } catch (err) {
      toast.error(formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined));
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      <PageHeader
        backHref="/forms"
        backLabel={t("form_back_to_forms")}
        title={isNew ? t("new_form") : (form?.title ?? t("new_form"))}
        meta={
          <StatusBadge
            status={status}
            tone={status === "draft" ? "warning" : undefined}
            dot
          />
        }
        actions={
          <>
            <Button
              type="button"
              variant="pillSecondary"
              onClick={() => setIsPreview((p) => !p)}
              className="gap-1.5"
              data-testid={isPreview ? "form-editor-tab-build" : "form-editor-tab-preview"}
            >
              {isPreview ? (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{t("form_back_to_edit")}</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t("form_tab_preview")}</span>
                </>
              )}
            </Button>

            {!locked ? (
              <>
                <Button
                  type="button"
                  variant="pillSecondary"
                  disabled={saving || publishing}
                  onClick={() => void handleSaveDraft()}
                  className="gap-1.5"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("form_save_draft")}</span>
                </Button>
                <Button
                  type="button"
                  variant="pillPrimary"
                  disabled={saving || publishing}
                  onClick={() => {
                    if (validateDraft()) setConfirmPublish(true);
                  }}
                  className="gap-1.5"
                >
                  {publishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("form_publish")}</span>
                </Button>
              </>
            ) : form ? (
              <>
                <Button asChild variant="pillSecondary">
                  <Link href={`/forms/${form.id}/responses`}>
                    <span>{t("view_responses")}</span>
                    <span dir="ltr" className="tabular-nums">
                      ({form.submissionCount})
                    </span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="pillPrimary"
                  disabled={status === "closed"}
                  onClick={() => setShareOpen(true)}
                >
                  {t("form_share_native")}
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {/* Published / Closed Status Banner */}
      {locked && form && (
        <section
          className={`grid gap-4 rounded-card border p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center ${
            status === "closed"
              ? "border-rose-200 bg-rose-50/80 text-rose-900"
              : "border-blue-200 bg-blue-50/80 text-blue-900"
          }`}
        >
          <div className="space-y-1">
            <strong className="block type-body font-bold">
              {status === "closed" ? t("form_closed_banner_title") : t("form_locked_title")}
            </strong>
            <p className="m-0 max-w-[68ch] type-meta opacity-85 leading-relaxed">
              {status === "closed" ? t("form_closed_banner_desc") : t("form_locked_desc")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManageForms && (
              status === "closed" ? (
                <Button
                  type="button"
                  variant="pillPrimary"
                  disabled={togglingClose}
                  onClick={() => toggleClosed(false)}
                >
                  {togglingClose && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("form_reopen")}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="pillSecondary"
                  disabled={togglingClose}
                  onClick={() => toggleClosed(true)}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  {togglingClose && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t("form_close_now")}</span>
                </Button>
              )
            )}
            {canManageForms && (
              <Button
                type="button"
                variant="pillSecondary"
                disabled={duplicating}
                onClick={duplicateForm}
              >
                {duplicating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t("form_duplicate")}</span>
              </Button>
            )}
          </div>
        </section>
      )}

      {isPreview ? (
        <FormPreviewCard
          title={title}
          description={description}
          fields={fields}
          useLocation={useLocation}
          radius={radius}
          maxResponses={
            maxResponsesEnabled &&
            Number.isInteger(Number(maxResponsesInput)) &&
            Number(maxResponsesInput) > 0
              ? Number(maxResponsesInput)
              : null
          }
        />
      ) : (
        <form
          onSubmit={onSaveClick}
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-7"
        >
          {/* Main Column: Form Details, Questions, Bottom Action Bar */}
          <div className="min-w-0 space-y-5">
            <section className="space-y-4 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card">
              <h2 className="type-label font-semibold uppercase tracking-wider text-slate-500">
                {t("form_details_section")}
              </h2>

              <div className="grid gap-1.5">
                <Label htmlFor="form-title" className="type-label font-semibold text-slate-700">
                  {t("form_title")} <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="form-title"
                  required
                  disabled={locked}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("form_title_placeholder")}
                  className="bg-slate-50/70 font-medium text-slate-900 focus-visible:bg-white"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="form-desc" className="type-label font-semibold text-slate-700">
                  {t("form_description")}
                </Label>
                <Textarea
                  id="form-desc"
                  disabled={locked}
                  rows={2}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-slate-50/70 text-slate-900 focus-visible:bg-white"
                />
              </div>
            </section>

            <FieldBuilder fields={fields} onChange={setFields} locked={locked} />

            {!locked && (
              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <Button
                  type="submit"
                  variant="pillSecondary"
                  disabled={saving || publishing}
                  className="min-h-11 w-full sm:flex-1 text-sm"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t("form_save_draft")}</span>
                </Button>
                <Button
                  type="button"
                  variant="pillSecondary"
                  disabled={saving || publishing}
                  onClick={() => setIsPreview(true)}
                  className="min-h-11 w-full sm:w-auto sm:px-6 gap-1.5 text-sm"
                >
                  <Eye className="h-4 w-4" />
                  <span>{t("form_tab_preview")}</span>
                </Button>
                <Button
                  type="button"
                  variant="pillPrimary"
                  disabled={saving || publishing}
                  onClick={() => {
                    if (validateDraft()) setConfirmPublish(true);
                  }}
                  className="min-h-11 w-full sm:flex-1 text-sm"
                >
                  {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t("form_publish")}</span>
                </Button>
              </div>
            )}
          </div>

          {/* Right Rail: Verification & Delivery (380px) */}
          <div className="space-y-4">
            <h2 className="type-label font-semibold uppercase tracking-wider text-slate-500">
              {t("form_verification_delivery")}
            </h2>

            {/* 1. Location Verification Card */}
            <section className="space-y-4 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-primary" />
                  <span className="type-body font-semibold text-slate-900">
                    {t("form_location_check")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <span className={useLocation ? "text-slate-900" : "text-slate-400"}>
                    {useLocation ? t("form_active") : t("form_inactive")}
                  </span>
                  <Switch
                    checked={useLocation}
                    disabled={savingLocation || !canManageForms}
                    onCheckedChange={handleLocationToggle}
                  />
                </div>
              </div>

              {useLocation ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    {point ? (
                      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-xs">
                        <dt className="text-slate-500">{t("latitude")}</dt>
                        <dd
                          dir="ltr"
                          className="m-0 font-mono font-medium tabular-nums text-slate-900"
                        >
                          {point.latitude.toFixed(6)}
                        </dd>
                        <dt className="text-slate-500">{t("longitude")}</dt>
                        <dd
                          dir="ltr"
                          className="m-0 font-mono font-medium tabular-nums text-slate-900"
                        >
                          {point.longitude.toFixed(6)}
                        </dd>
                        <dt className="text-slate-500">{t("radius_meters")}</dt>
                        <dd
                          dir="ltr"
                          className="m-0 font-semibold tabular-nums text-primary"
                        >
                          {radius} {t("form_meter_unit")}
                        </dd>
                      </dl>
                    ) : (
                      <p className="m-0 text-xs text-slate-500">{t("form_need_point")}</p>
                    )}

                    {canManageForms && (
                      <Button
                        type="button"
                        variant="pillPrimary"
                        size="sm"
                        disabled={savingLocation}
                        onClick={() => setLocationDialog("menu")}
                        className="shrink-0"
                      >
                        {point ? t("edit") : t("form_set_location")}
                      </Button>
                    )}
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setLocationDialog("map")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setLocationDialog("map");
                      }
                    }}
                    className="cursor-pointer overflow-hidden rounded-xl border border-border-subtle"
                  >
                    <MapPicker point={point} radius={radius} interactive={false} className="h-44" />
                  </div>

                  {locked && (
                    <p className="m-0 text-[11px] font-medium text-primary">
                      {t("form_location_live_note")}
                    </p>
                  )}
                </div>
              ) : (
                <p className="m-0 text-xs text-slate-500">{t("form_location_off_desc")}</p>
              )}
            </section>

            {/* 2. Submission Window Card */}
            <section className="space-y-3 rounded-card border border-border bg-white p-4 sm:p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-primary" />
                  <span className="type-body font-semibold text-slate-900">
                    {t("form_time_check")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <span className={timeEnabled ? "text-slate-900" : "text-slate-400"}>
                    {timeEnabled ? t("form_active") : t("form_inactive")}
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
                  <div className="grid gap-1.5">
                    <Label
                      htmlFor="form-opens-at"
                      className="text-xs font-semibold text-slate-600"
                    >
                      {t("form_opens_at")}
                    </Label>
                    <Input
                      id="form-opens-at"
                      type="datetime-local"
                      dir="ltr"
                      disabled={locked}
                      value={opensAt}
                      onChange={(e) => setOpensAt(e.target.value)}
                      className="bg-slate-50/70 text-start tabular-nums focus-visible:bg-white"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label
                      htmlFor="form-closes-at"
                      className="text-xs font-semibold text-slate-600"
                    >
                      {t("form_closes_at")}
                    </Label>
                    <Input
                      id="form-closes-at"
                      type="datetime-local"
                      dir="ltr"
                      disabled={locked}
                      value={closesAt}
                      onChange={(e) => setClosesAt(e.target.value)}
                      className="bg-slate-50/70 text-start tabular-nums focus-visible:bg-white"
                    />
                  </div>
                </div>
              ) : (
                <p className="m-0 text-xs text-slate-500">{t("form_anytime_desc")}</p>
              )}
            </section>

            {/* 3. Grouped Access & Delivery Settings Card */}
            <section className="divide-y divide-slate-100 rounded-card border border-border bg-white shadow-card overflow-hidden">
              {/* One Per Device */}
              <div className="space-y-1.5 p-4 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-sm font-semibold text-slate-900">
                      {t("form_one_per_device")}
                    </span>
                  </div>
                  <Switch
                    disabled={locked}
                    checked={onePerDevice}
                    onCheckedChange={setOnePerDevice}
                  />
                </div>
                <p className="m-0 ps-6.5 text-xs text-slate-500 leading-relaxed">
                  {t("form_one_per_device_desc")}
                </p>
              </div>

              {/* Max Responses Quota */}
              <div className="space-y-2.5 p-4 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-sm font-semibold text-slate-900">
                      {t("form_max_responses")}
                    </span>
                  </div>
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
                {maxResponsesEnabled ? (
                  <div className="ps-6.5">
                    <Input
                      type="number"
                      dir="ltr"
                      min={1}
                      max={100000}
                      step={1}
                      disabled={locked}
                      value={maxResponsesInput}
                      onChange={(e) => setMaxResponsesInput(e.target.value)}
                      placeholder={t("form_max_responses_placeholder")}
                      data-testid="form-max-responses-input"
                      className="bg-slate-50/70 text-start font-mono tabular-nums focus-visible:bg-white"
                    />
                  </div>
                ) : (
                  <p className="m-0 ps-6.5 text-xs text-slate-500 leading-relaxed">
                    {t("form_max_responses_desc")}
                  </p>
                )}
              </div>

              {/* Auto-Announce on Publish */}
              <div className="space-y-2.5 p-4 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Megaphone className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-sm font-semibold text-slate-900">
                      {t("form_auto_announce")}
                    </span>
                  </div>
                  <Switch
                    disabled={locked}
                    checked={autoAnnounce}
                    onCheckedChange={setAutoAnnounce}
                  />
                </div>
                <p className="m-0 ps-6.5 text-xs text-slate-500 leading-relaxed">
                  {t("form_auto_announce_desc")}
                </p>
                {autoAnnounce && (
                  <div className="grid gap-1.5 ps-6.5 pt-0.5">
                    <span className="text-xs font-semibold text-slate-600">
                      {t("form_announce_category")}
                    </span>
                    <Select
                      disabled={locked}
                      value={announceCategory}
                      onValueChange={(v) => setAnnounceCategory(v as AnnounceCategory)}
                    >
                      <SelectTrigger className="bg-slate-50/70">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ANNOUNCE_CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${CATEGORY_DOT[cat]}`}
                              />
                              <span>{t(`cat_${cat.toLowerCase()}`)}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Allow Edit Response */}
              <div className="space-y-1.5 p-4 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Pencil
                      className={`h-4 w-4 shrink-0 ${useLocation ? "text-slate-400" : "text-primary"}`}
                    />
                    <span
                      className={`text-sm font-semibold ${useLocation ? "text-slate-500" : "text-slate-900"}`}
                    >
                      {t("form_allow_edit_response")}
                    </span>
                  </div>
                  <Switch
                    disabled={locked || useLocation}
                    checked={!useLocation && allowEditResponse}
                    onCheckedChange={setAllowEditResponse}
                    data-testid="form-allow-edit-switch"
                  />
                </div>
                <p className="m-0 ps-6.5 text-xs text-slate-500 leading-relaxed">
                  {useLocation
                    ? t("form_allow_edit_location_locked")
                    : t("form_allow_edit_response_desc")}
                </p>
              </div>
            </section>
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
