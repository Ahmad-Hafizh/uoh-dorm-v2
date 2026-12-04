"use client";

import { Suspense, use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useI18n } from "@/context/I18nContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { api } from "@/lib/api";
import { locate } from "@/lib/forms/location";
import { cleanSubmission, type AnswerValue, type FieldProblem, type FormField } from "@/lib/forms/fields";
import type { ScheduleState } from "@/lib/forms/schedule";
import { formatUniversityId } from "@/lib/university-id";
import {
  AllowLocationArt,
  CalendarArt,
  PermissionArt,
  SuccessArt,
  TooFarArt,
} from "@/app/(app)/forms/_components/Illustrations";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, ArrowLeft, Loader2, Pencil } from "lucide-react";
import FileUpload from "@/components/shared/FileUpload";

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
  fields: FormField[];
};

export default function PublicFormPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#f7f7f7] grid place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0864fc]" />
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
    <div className="flex flex-1 flex-col items-center justify-between text-center pt-4 pb-6 gap-6">
      <div className="w-full flex flex-col items-center gap-4 my-auto">
        {art}
        {heading && (
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#242427] mt-2 leading-snug">
            {heading}
          </h2>
        )}
        {body && (
          <p className="text-sm text-[#77777f] max-w-[34ch] leading-relaxed m-0">{body}</p>
        )}
        {extra}
      </div>
      {action && <div className="w-full pt-2">{action}</div>}
    </div>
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

  const [verified, setVerified] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<"" | "outside" | "weakSignal" | "denied" | "gps">("");
  const [geoFacts, setGeoFacts] = useState<{ distance: number; accuracy: number } | null>(null);

  const [universityId, setUniversityId] = useState("");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [wasUpdated, setWasUpdated] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  const submissionIdRef = useRef("");

  useEffect(() => {
    if (user && user.role === "student" && user.universityId && !universityId) {
      setUniversityId(formatUniversityId(user.universityId) ?? user.universityId);
    }
  }, [user, universityId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFoundErr(false);
    api
      .get<PublicForm>(`/forms/${encodeURIComponent(id)}/public`)
      .then((res) => {
        if (!active) return;
        setForm(res.data);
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
        if (axios.isAxiosError(err) && err.response?.status === 404) setNotFoundErr(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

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
        const data = err.response?.data as { code?: string; distance?: number; accuracy?: number } | undefined;
        if (data?.code === "outside" || data?.code === "weakSignal" || data?.code === "gps") {
          setLocationError(data.code);
          if (typeof data.distance === "number" && typeof data.accuracy === "number") {
            setGeoFacts({ distance: data.distance, accuracy: data.accuracy });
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

    const cleaned = cleanSubmission(form.fields, { universityId, answers });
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
          | { code?: string; field?: string; problem?: "required" | "format"; distance?: number; accuracy?: number }
          | undefined;
        const code = data?.code;
        if (code === "outside" || code === "weakSignal" || code === "gps") {
          setLocationError(code);
          if (typeof data?.distance === "number" && typeof data?.accuracy === "number") {
            setGeoFacts({ distance: data.distance, accuracy: data.accuracy });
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
          setSubmitError(err.response?.data?.detail || "Submission failed");
        }
      } else {
        setSubmitError("Submission failed");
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

  const inputCls =
    "w-full min-h-12 rounded-xl border-[1.5px] border-transparent bg-white px-4 py-2.5 text-[15px] font-medium text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] placeholder:font-normal placeholder:text-[#77777f]/70 focus:border-[#0864fc] focus:outline-none";

  return (
    <div className="min-h-dvh bg-[#f7f7f7] flex flex-col">
      {/* UOH Form top chrome */}
      <header className="w-full max-w-[560px] mx-auto px-5 pt-5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {user && (
            <Link
              href="/forms"
              className="h-9 w-9 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.06)] grid place-items-center text-[#242427] hover:bg-slate-50"
              aria-label={t("form_back_to_forms")}
            >
              <ArrowLeft className="h-4 w-4 rtl-flip" />
            </Link>
          )}
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/uoh-crest.png" alt="UoH" className="h-7 w-7 object-contain" />
            <span className="text-sm font-bold text-[#003b9e] tracking-tight leading-tight">
              {t("app_name")}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLang(lang === "ar" ? "en" : "ar")}
          className="h-9 rounded-full bg-[#efeff0] px-3.5 text-xs font-semibold text-[#242427] hover:bg-[#e5e5e7] transition-colors"
        >
          {lang === "ar" ? "EN" : "عربي"}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[520px] mx-auto px-5 pb-10 flex flex-col">
        {form && !loading && !notFoundErr && (
          <div className="text-center pt-4 pb-2">
            <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#242427] leading-tight [text-wrap:balance]">
              {form.title}
            </h1>
            {form.description && verified && !success && !locationError && (
              <p className="text-sm text-[#77777f] mt-2 leading-relaxed">{form.description}</p>
            )}
          </div>
        )}

        {loading ? (
          <Stage
            art={<div className="h-56 w-56 rounded-full bg-[#efeff0] animate-pulse mx-auto" />}
            heading=""
            body=""
          />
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
                <Link
                  href="/forms"
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90"
                >
                  {t("form_back_to_forms")}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => window.close()}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90"
                >
                  {t("close")}
                </button>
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
                <div className="inline-flex items-center gap-4 rounded-xl bg-white px-4 py-2.5 text-xs shadow-[0_1px_2px_rgba(0,0,0,.05)] tabular-nums text-[#242427]">
                  <span>
                    <span className="text-[#77777f]">{t("current_distance")}</span>{" "}
                    <strong>{geoFacts.distance} m</strong>
                  </span>
                  <span className="text-[#d9d9db]">|</span>
                  <span>
                    <span className="text-[#77777f]">{t("form_accuracy")}:</span>{" "}
                    <strong>±{geoFacts.accuracy} m</strong>
                  </span>
                </div>
              )
            }
            action={
              <button
                type="button"
                disabled={locating}
                onClick={verifyLocation}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("retry_location")}
              </button>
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
              <button
                type="button"
                disabled={locating}
                onClick={verifyLocation}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("retry_location")}
              </button>
            }
          />
        ) : !verified ? (
          <Stage
            art={<AllowLocationArt />}
            heading={t("form_allow_location_title")}
            body={t("form_allow_location_desc").replace("{radius}", String(form.radius))}
            action={
              <button
                type="button"
                disabled={locating}
                onClick={verifyLocation}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
              >
                {locating && <Loader2 className="h-4 w-4 animate-spin" />}
                {locating ? t("verifying_location") : t("form_verify_location_btn")}
              </button>
            }
          />
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col justify-between gap-6 pt-4">
            <div className="space-y-5">
              {isEditingExisting && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#eaf2ff] border border-[#bfdbfe] px-4 py-3 text-xs text-[#003b9e]">
                  <Pencil className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{t("form_editing_response_banner")}</span>
                </div>
              )}

              {submitError && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#fff0f0] border border-[#f3b4b8] px-4 py-3 text-xs text-[#a83340]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* University ID (built-in) */}
              <div className="grid gap-1.5">
                <label htmlFor="universityId" className="text-[13px] font-semibold text-[#737373]">
                  {t("university_id")} <span className="text-[#d25561]">*</span>
                </label>
                <input
                  id="universityId"
                  dir="ltr"
                  required
                  disabled={isEditingExisting}
                  value={universityId}
                  onChange={(e) => {
                    setUniversityId(e.target.value);
                    if (fieldProblem?.field === "universityId") setFieldProblem(null);
                    if (submitError) setSubmitError("");
                  }}
                  placeholder={t("form_university_id_placeholder")}
                  className={`${inputCls} font-mono disabled:opacity-70`}
                />
                {user && user.role === "student" && (
                  <p className="text-[11px] text-[#77777f] m-0">{t("form_prefilled_notice")}</p>
                )}
                {fieldProblem?.field === "universityId" && (
                  <p className="text-xs text-[#d25561] m-0">
                    {fieldProblem.problem === "required"
                      ? t("form_field_required_err")
                      : t("form_field_format_err")}
                  </p>
                )}
              </div>

              {/* Custom fields */}
              {form.fields.map((f) => {
                const val = answers[f.id];
                const strVal = typeof val === "string" ? val : "";
                const err = fieldProblem?.field === f.id ? fieldProblem.problem : null;

                return (
                  <div key={f.id} className="grid gap-1.5">
                    <label htmlFor={`field-${f.id}`} className="text-[13px] font-semibold text-[#737373]">
                      {f.label} {f.required && <span className="text-[#d25561]">*</span>}
                    </label>

                    {f.type === "textarea" ? (
                      <textarea
                        id={`field-${f.id}`}
                        required={f.required}
                        rows={3}
                        value={strVal}
                        onChange={(e) => setAnswer(f.id, e.target.value)}
                        className={`${inputCls} min-h-[96px] py-3`}
                      />
                    ) : f.type === "select" ? (
                      <Select value={strVal} onValueChange={(v) => setAnswer(f.id, v)}>
                        <SelectTrigger className="min-h-12 rounded-xl border-0 bg-white px-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                          <SelectValue placeholder={t("dropdown_placeholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          {(f.options ?? []).map((opt) => (
                            <SelectItem key={opt} value={opt}>
                              {opt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : f.type === "single_choice" ? (
                      <RadioGroup
                        value={strVal}
                        onValueChange={(v) => setAnswer(f.id, v)}
                        className="rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.04)] space-y-2.5"
                      >
                        {(f.options ?? []).map((opt) => (
                          <div key={opt} className="flex items-center gap-2.5">
                            <RadioGroupItem value={opt} id={`${f.id}-${opt}`} />
                            <label htmlFor={`${f.id}-${opt}`} className="text-sm font-medium text-[#242427] cursor-pointer">
                              {opt}
                            </label>
                          </div>
                        ))}
                      </RadioGroup>
                    ) : f.type === "multi_choice" ? (
                      <div className="rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.04)] space-y-2.5">
                        {(f.options ?? []).map((opt) => {
                          const arr = Array.isArray(val) ? val : [];
                          const checked = arr.includes(opt);
                          return (
                            <div key={opt} className="flex items-center gap-2.5">
                              <Checkbox
                                id={`${f.id}-${opt}`}
                                checked={checked}
                                onCheckedChange={(c) =>
                                  setAnswer(f.id, c ? [...arr, opt] : arr.filter((x) => x !== opt))
                                }
                              />
                              <label htmlFor={`${f.id}-${opt}`} className="text-sm font-medium text-[#242427] cursor-pointer">
                                {opt}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    ) : f.type === "file" ? (
                      user ? (
                        <div className="rounded-xl bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                          <FileUpload
                            kind="form"
                            value={strVal || null}
                            onChange={(fid) => setAnswer(f.id, fid ?? "")}
                          />
                        </div>
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 space-y-2">
                          <p className="m-0">{t("form_file_signin_required")}</p>
                          <Link
                            href="/login"
                            className="inline-flex items-center rounded-full bg-amber-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
                          >
                            {t("sign_in")}
                          </Link>
                        </div>
                      )
                    ) : (
                      <input
                        id={`field-${f.id}`}
                        type={
                          f.type === "number" ||
                          f.type === "email" ||
                          f.type === "tel" ||
                          f.type === "date" ||
                          f.type === "time"
                            ? f.type
                            : "text"
                        }
                        dir={f.type === "email" || f.type === "tel" || f.type === "time" ? "ltr" : "auto"}
                        required={f.required}
                        value={strVal}
                        onChange={(e) => setAnswer(f.id, e.target.value)}
                        className={inputCls}
                      />
                    )}

                    {err && (
                      <p className="text-xs text-[#d25561] m-0">
                        {err === "required" ? t("form_field_required_err") : t("form_field_format_err")}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEditingExisting ? (
                t("form_update_response")
              ) : (
                t("submit")
              )}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
