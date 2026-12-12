"use client";

import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { api, formatApiError } from "@/lib/api";
import { locate } from "@/lib/forms/location";
import {
  cleanSubmission,
  type AnswerValue,
  type FieldProblem,
  type FormField,
} from "@/lib/forms/fields";
import type { ScheduleState } from "@/lib/forms/schedule";
import { formatUniversityId } from "@/lib/university-id";
import {
  AllowLocationArt,
  CalendarArt,
  PermissionArt,
  SuccessArt,
  TooFarArt,
} from "@/app/(app)/forms/_components/Illustrations";
import { FormFieldRenderer } from "@/app/(app)/forms/_components/FormFieldRenderer";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, ArrowLeft, Loader2, Lock, Pencil } from "lucide-react";

type PublicForm = {
  id: string;
  title: string;
  description: string;
  draft: boolean;
  useLocation: boolean;
  radius: number;
  opensAt: string | null;
  closesAt: string | null;
  schedule: ScheduleState;
  maxResponses: number | null;
  submissionCount: number;
  isFull: boolean;
  allowEditResponse: boolean;
  mySubmission: {
    id: string;
    answers: Record<string, AnswerValue>;
    submittedAt: string;
  } | null;
  myUniversityId: string | null;
  lockedAnswers: Record<string, string>;
  fields: FormField[];
};

export default function PublicFormPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center bg-slate-50/80">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <PublicFormInner params={params} />
    </Suspense>
  );
}

function Stage({
  art,
  heading,
  body,
  extra,
  action,
}: {
  art: React.ReactNode;
  heading: string;
  body: string;
  extra?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card className="my-auto flex flex-col items-center gap-5 rounded-card border-border bg-white p-6 sm:p-8 text-center shadow-card">
      <div className="flex w-full flex-col items-center gap-3.5">
        {art}
        {heading && (
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 leading-snug">
            {heading}
          </h2>
        )}
        {body && <p className="m-0 max-w-[34ch] text-sm leading-relaxed text-slate-500">{body}</p>}
        {extra}
      </div>
      {action && <div className="w-full pt-1">{action}</div>}
    </Card>
  );
}

function PublicFormInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();

  const [form, setForm] = useState<PublicForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundErr, setNotFoundErr] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [verified, setVerified] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<
    "" | "outside" | "weakSignal" | "denied" | "gps"
  >("");
  const [geoFacts, setGeoFacts] = useState<{ distance?: number; accuracy: number } | null>(null);

  const [universityIdInput, setUniversityIdInput] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [wasUpdated, setWasUpdated] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const submissionIdRef = useRef("");

  const prefilledUniversityId =
    form?.myUniversityId ||
    (user && user.role === "student" && user.universityId
      ? (formatUniversityId(user.universityId) ?? user.universityId)
      : "");
  const isUniversityIdLocked = Boolean(
    isEditingExisting || (user && user.role === "student" && prefilledUniversityId),
  );
  const universityId = isUniversityIdLocked
    ? prefilledUniversityId
    : (universityIdInput ?? prefilledUniversityId);

  const lockedProfileAnswers = form?.lockedAnswers ?? {};

  const retryLoadForm = useCallback(() => {
    setLoading(true);
    setNotFoundErr(false);
    setLoadError(null);
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get<PublicForm>(`/forms/${encodeURIComponent(id)}/public`)
      .then((res) => {
        if (!active) return;
        setForm(res.data);
        setNotFoundErr(false);
        setLoadError(null);
        if (!res.data.useLocation) setVerified(true);
        if (
          res.data.mySubmission &&
          res.data.allowEditResponse &&
          !res.data.useLocation &&
          res.data.schedule.state === "open"
        ) {
          setAnswers(res.data.mySubmission.answers ?? {});
          setIsEditingExisting(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFoundErr(true);
        } else {
          setLoadError(
            formatApiError(axios.isAxiosError(err) ? err.response?.data?.detail : undefined),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadTick]);

  const setAnswer = (fid: string, val: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [fid]: val }));
    if (fieldProblem?.field === fid) setFieldProblem(null);
    if (submitError) setSubmitError("");
  };

  async function verifyLocation() {
    setLocating(true);
    setLocationError("");
    setGeoFacts(null);
    try {
      const pos = await locate();
      await api.post(`/forms/${encodeURIComponent(id)}/location`, pos);
      setVerified(true);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as
          | { code?: string; distance?: number; accuracy?: number }
          | undefined;
        if (data?.code === "outside" || data?.code === "weakSignal" || data?.code === "gps") {
          setLocationError(data.code);
          if (typeof data.accuracy === "number") {
            setGeoFacts({
              ...(typeof data.distance === "number" ? { distance: data.distance } : {}),
              accuracy: data.accuracy,
            });
          }
          return;
        }
      }
      const geoErr = err as { code?: number };
      setLocationError(geoErr?.code === 1 ? "denied" : "gps");
    } finally {
      setLocating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return;
    setSubmitError("");
    setFieldProblem(null);

    const mergedAnswers: Record<string, AnswerValue> = {
      ...answers,
      ...lockedProfileAnswers,
    };
    const cleaned = cleanSubmission(form.fields, { universityId, answers: mergedAnswers });
    if ("field" in cleaned) {
      setFieldProblem(cleaned);
      return;
    }

    setSubmitting(true);
    try {
      let pos: { latitude: number; longitude: number; accuracy: number } | undefined;
      if (form.useLocation) {
        try {
          pos = await locate();
        } catch (err) {
          const geoErr = err as { code?: number };
          setLocationError(geoErr?.code === 1 ? "denied" : "gps");
          setSubmitting(false);
          return;
        }
      }

      if (isEditingExisting) {
        await api.patch(`/forms/${encodeURIComponent(id)}/submit`, {
          answers: cleaned.answers,
        });
        setWasUpdated(true);
        setSuccess(true);
        void refreshNotifications();
        return;
      }

      if (!submissionIdRef.current && typeof crypto !== "undefined") {
        submissionIdRef.current = crypto.randomUUID();
      }
      const payload = {
        universityId: cleaned.universityId,
        answers: cleaned.answers,
        submissionId: submissionIdRef.current || crypto.randomUUID(),
        ...(pos ?? {}),
      };

      for (let attempt = 0; ; attempt++) {
        try {
          await api.post(`/forms/${encodeURIComponent(id)}/submit`, payload);
          setSuccess(true);
          void refreshNotifications();
          return;
        } catch (err) {
          const status = axios.isAxiosError(err) ? err.response?.status : undefined;
          if (attempt < 2 && (!status || status === 503 || status === 502 || status === 504)) {
            await new Promise((r) => setTimeout(r, 350 * 2 ** attempt));
            continue;
          }
          throw err;
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as
          | {
              code?: string;
              field?: string;
              problem?: "required" | "format";
              distance?: number;
              accuracy?: number;
            }
          | undefined;
        const code = data?.code;
        if (code === "outside" || code === "weakSignal" || code === "gps") {
          setLocationError(code);
          if (typeof data?.accuracy === "number") {
            setGeoFacts({
              ...(typeof data.distance === "number" ? { distance: data.distance } : {}),
              accuracy: data.accuracy,
            });
          }
        } else if (code === "studentNotFound") {
          setSubmitError(t("form_student_not_found"));
        } else if (code === "duplicate") {
          setSubmitError(t("form_duplicate_error"));
        } else if (code === "full") {
          setForm((prev) => (prev ? { ...prev, isFull: true } : prev));
          setSubmitError(t("form_quota_full_desc"));
        } else if (code === "authRequired") {
          setSubmitError(t("form_file_signin_required"));
        } else if (code === "deviceUsed") {
          setSubmitError(t("form_device_used_error"));
        } else if (code === "formChanged") {
          setVerified(false);
          setSubmitError(t("form_changed_error"));
        } else if (code === "closed" || code === "notOpen") {
          setSubmitError(t("form_closed_warning"));
        } else if (code === "invalid" && data?.field && data?.problem) {
          setFieldProblem({ field: data.field, problem: data.problem });
        } else {
          setSubmitError(err.response?.data?.detail || t("form_submit_failed"));
        }
      } else {
        setSubmitError(t("form_submit_failed"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleString(lang === "ar" ? "ar-SA" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50/80">
      {/* Top bar */}
      <header className="mx-auto flex w-full max-w-[560px] items-center justify-between gap-2 px-4 sm:px-5 pt-4 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {user && (
            <Button
              asChild
              variant="pillSecondary"
              size="icon"
              className="shrink-0"
              aria-label={t("form_back_to_forms")}
            >
              <Link href="/forms" aria-label={t("form_back_to_forms")}>
                <ArrowLeft className="h-4 w-4 rtl-flip" />
              </Link>
            </Button>
          )}
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uoh-crest.png" alt="UoH" className="h-7 w-7 shrink-0 object-contain" />
            <span className="truncate text-sm font-bold tracking-tight text-primary leading-tight">
              {t("app_name")}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="pillSecondary"
          size="sm"
          onClick={() => setLang(lang === "ar" ? "en" : "ar")}
        >
          {lang === "ar" ? "EN" : "عربي"}
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col gap-4 px-4 sm:px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {form && !loading && !notFoundErr && !loadError && (
          <div className="text-center pt-1 space-y-2">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              {form.title}
            </h1>
            {form.description && verified && !success && !locationError && (
              <p className="text-sm leading-relaxed text-slate-500 whitespace-pre-wrap">
                {form.description}
              </p>
            )}
            {form.useLocation && verified && !success && !locationError && (
              <div className="pt-0.5">
                <StatusBadge tone="success" label={t("form_location_verified")} dot />
              </div>
            )}
          </div>
        )}

        {loading ? (
          <Card
            className="my-auto flex flex-col items-center gap-4 p-6 sm:p-8"
            role="status"
            aria-busy="true"
            aria-label={t("loading")}
          >
            <Skeleton className="h-44 w-44 rounded-full" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64" />
          </Card>
        ) : loadError ? (
          <div className="my-auto">
            <ErrorState message={loadError} onRetry={retryLoadForm} retrying={loading} />
          </div>
        ) : notFoundErr || !form ? (
          <Stage
            art={<CalendarArt />}
            heading={t("form_not_found_title")}
            body={t("form_not_found_desc")}
          />
        ) : success ? (
          <Stage
            art={<SuccessArt />}
            heading={wasUpdated ? t("form_response_updated_title") : t("form_submitted_title")}
            body={wasUpdated ? t("form_response_updated_desc") : t("form_submitted_desc")}
            action={
              user ? (
                <Button asChild variant="pillPrimary" className="min-h-11 w-full rounded-full text-sm">
                  <Link href="/forms">{t("form_back_to_forms")}</Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="pillPrimary"
                  onClick={() => window.close()}
                  className="min-h-11 w-full rounded-full text-sm"
                >
                  {t("close")}
                </Button>
              )
            }
          />
        ) : form.draft ? (
          <Stage
            art={<CalendarArt />}
            heading={t("form_draft_public_title")}
            body={t("form_draft_public_desc")}
          />
        ) : form.schedule.state === "notOpen" ? (
          <Stage
            art={<CalendarArt />}
            heading={t("form_not_open_title")}
            body={t("form_not_open_desc").replace("{time}", fmtTime(form.schedule.at))}
          />
        ) : form.schedule.state === "closed" ? (
          <Stage
            art={<CalendarArt />}
            heading={t("form_closed")}
            body={t("form_closed_warning")}
          />
        ) : form.mySubmission && !isEditingExisting ? (
          <Stage
            art={<SuccessArt />}
            heading={t("form_already_submitted_title")}
            body={t("form_already_submitted_desc")}
          />
        ) : form.isFull && !isEditingExisting ? (
          <Stage
            art={<CalendarArt />}
            heading={t("form_quota_full_title")}
            body={t("form_quota_full_desc")}
          />
        ) : locationError === "outside" || locationError === "weakSignal" ? (
          <Stage
            art={<TooFarArt />}
            heading={
              locationError === "outside"
                ? t("form_outside_title")
                : t("form_weak_signal_title")
            }
            body={
              locationError === "outside"
                ? t("form_outside_desc").replace("{radius}", String(form.radius))
                : t("form_weak_signal_desc").replace("{accuracy}", String(geoFacts?.accuracy ?? 100))
            }
            extra={
              geoFacts && (
                <div className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-2xl border border-border-subtle bg-slate-50 px-4 py-2.5 text-xs text-slate-900 tabular-nums">
                  {typeof geoFacts.distance === "number" && (
                    <>
                      <span>
                        <span className="text-slate-500">{t("current_distance")}</span>{" "}
                        <strong dir="ltr" className="inline-block tabular-nums">
                          ~{geoFacts.distance} {t("form_meter_unit")}
                        </strong>
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        |
                      </span>
                    </>
                  )}
                  <span>
                    <span className="text-slate-500">{t("form_accuracy")}:</span>{" "}
                    <strong dir="ltr" className="inline-block tabular-nums">
                      ±{geoFacts.accuracy} {t("form_meter_unit")}
                    </strong>
                  </span>
                </div>
              )
            }
            action={
              <Button
                type="button"
                variant="pillPrimary"
                disabled={locating}
                onClick={verifyLocation}
                className="min-h-11 w-full rounded-full text-sm"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t("retry_location")}</span>
              </Button>
            }
          />
        ) : locationError ? (
          <Stage
            art={<PermissionArt />}
            heading={
              locationError === "denied" ? t("form_denied_title") : t("form_gps_error_title")
            }
            body={
              locationError === "denied" ? t("form_denied_desc") : t("form_gps_error_desc")
            }
            action={
              <Button
                type="button"
                variant="pillPrimary"
                disabled={locating}
                onClick={verifyLocation}
                className="min-h-11 w-full rounded-full text-sm"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t("retry_location")}</span>
              </Button>
            }
          />
        ) : !verified ? (
          <Stage
            art={<AllowLocationArt />}
            heading={t("form_allow_location_title")}
            body={t("form_allow_location_desc").replace("{radius}", String(form.radius))}
            action={
              <Button
                type="button"
                variant="pillPrimary"
                disabled={locating}
                onClick={verifyLocation}
                className="min-h-11 w-full rounded-full text-sm"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{locating ? t("verifying_location") : t("form_verify_location_btn")}</span>
              </Button>
            }
          />
        ) : (
          <Card className="rounded-card border-border bg-white p-5 sm:p-6 shadow-card">
            <form onSubmit={handleSubmit} className="space-y-5">
              {isEditingExisting && (
                <Alert
                  size="slim"
                  className="border-blue-200 bg-blue-50/80 text-blue-900 [&>svg]:text-blue-600"
                >
                  <Pencil className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    {t("form_editing_response_banner")}
                  </AlertDescription>
                </Alert>
              )}

              {submitError && (
                <Alert variant="destructive" size="slim">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-relaxed">
                    {submitError}
                  </AlertDescription>
                </Alert>
              )}

              {/* University ID (built-in) */}
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="universityId" className="text-xs font-semibold text-slate-700">
                    {t("university_id")} <span className="text-rose-600">*</span>
                  </Label>
                  {isUniversityIdLocked && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100/90 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      <Lock className="h-2.5 w-2.5 shrink-0" />
                      <span>{t("form_autofilled_locked")}</span>
                    </span>
                  )}
                </div>
                <Input
                  id="universityId"
                  dir="ltr"
                  required
                  disabled={isUniversityIdLocked}
                  value={universityId}
                  onChange={(e) => {
                    if (isUniversityIdLocked) return;
                    setUniversityIdInput(e.target.value);
                    if (fieldProblem?.field === "universityId") setFieldProblem(null);
                    if (submitError) setSubmitError("");
                  }}
                  placeholder={t("form_university_id_placeholder")}
                  className={
                    isUniversityIdLocked
                      ? "bg-slate-50/90 text-start font-mono font-semibold text-slate-700 tabular-nums cursor-not-allowed opacity-100"
                      : "bg-white text-start font-mono tabular-nums"
                  }
                />
                {user && user.role === "student" && (
                  <p className="m-0 text-[11px] text-slate-500">{t("form_prefilled_notice")}</p>
                )}
                {fieldProblem?.field === "universityId" && (
                  <p className="m-0 text-xs font-medium text-rose-600">
                    {fieldProblem.problem === "required"
                      ? t("form_field_required_err")
                      : t("form_field_format_err")}
                  </p>
                )}
              </div>

              {/* Custom fields */}
              {form.fields.map((f) => {
                const isFieldLocked = Object.prototype.hasOwnProperty.call(
                  lockedProfileAnswers,
                  f.id,
                );
                return (
                  <FormFieldRenderer
                    key={f.id}
                    field={f}
                    value={isFieldLocked ? lockedProfileAnswers[f.id] : answers[f.id]}
                    onChange={(val) => {
                      if (!isFieldLocked) setAnswer(f.id, val);
                    }}
                    idPrefix="field"
                    locked={isFieldLocked}
                    error={fieldProblem?.field === f.id ? fieldProblem.problem : null}
                    fileMode={user ? "upload" : "signin_required"}
                  />
                );
              })}

              <Button
                type="submit"
                variant="pillPrimary"
                disabled={submitting}
                className="min-h-12 w-full rounded-full text-sm sm:text-[15px]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isEditingExisting ? t("form_update_response") : t("submit")}</span>
              </Button>
            </form>
          </Card>
        )}
      </main>
    </div>
  );
}
