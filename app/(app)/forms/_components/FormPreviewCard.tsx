"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye, MapPin, Upload, Users } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { cleanSubmission, type AnswerValue, type FieldProblem, type FormField } from "@/lib/forms/fields";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const inputCls =
  "w-full min-h-12 rounded-xl border-[1.5px] border-transparent bg-white px-4 text-sm font-medium text-[#242427] shadow-[0_1px_2px_rgba(0,0,0,.04)] placeholder:text-[#77777f]/65 focus:border-[#0864fc] focus:outline-none";

export function FormPreviewCard({
  title,
  description,
  fields,
  useLocation,
  radius,
  maxResponses,
}: {
  title: string;
  description: string;
  fields: FormField[];
  useLocation: boolean;
  radius: number;
  maxResponses: number | null;
}) {
  const { t, lang } = useI18n();
  const [universityId, setUniversityId] = useState("S20240001");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);

  const setAnswer = (fid: string, val: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [fid]: val }));
    if (fieldProblem?.field === fid) setFieldProblem(null);
  };

  function handlePreviewSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldProblem(null);
    const cleaned = cleanSubmission(fields, { universityId, answers });
    if ("field" in cleaned) {
      setFieldProblem(cleaned);
      return;
    }
    toast.success(t("form_preview_submit_toast"));
  }

  return (
    <div className="mx-auto max-w-[560px] space-y-4" data-testid="form-live-preview">
      <div className="flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs font-medium text-blue-900">
        <Eye className="h-4 w-4 text-blue-600 shrink-0" />
        <span>{t("form_preview_notice")}</span>
      </div>

      <div className="rounded-[22px] bg-[#f7f7f7] border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#242427]">
            {title.trim() || t("form_title")}
          </h2>
          {description.trim() && (
            <p className="text-sm text-[#77777f] leading-relaxed whitespace-pre-wrap">
              {description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {useLocation && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-700 shadow-2xs">
                <MapPin className="h-3 w-3" />
                {t("form_location_check")} ({radius} {lang === "ar" ? "م" : "m"})
              </span>
            )}
            {maxResponses !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-2xs tabular-nums">
                <Users className="h-3 w-3" />
                {t("form_max_responses")}: {maxResponses}
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handlePreviewSubmit} className="space-y-4">
          {/* University ID (built-in) */}
          <div className="grid gap-1.5">
            <label htmlFor="preview-uid" className="text-[13px] font-semibold text-[#737373]">
              {t("university_id")} <span className="text-[#d25561]">*</span>
            </label>
            <input
              id="preview-uid"
              dir="ltr"
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                if (fieldProblem?.field === "universityId") setFieldProblem(null);
              }}
              placeholder={t("form_university_id_placeholder")}
              className={`${inputCls} font-mono`}
            />
            {fieldProblem?.field === "universityId" && (
              <p className="text-xs text-[#d25561] m-0">
                {fieldProblem.problem === "required"
                  ? t("form_field_required_err")
                  : t("form_field_format_err")}
              </p>
            )}
          </div>

          {/* Custom fields */}
          {fields.map((f) => {
            const val = answers[f.id];
            const strVal = typeof val === "string" ? val : "";
            const err = fieldProblem?.field === f.id ? fieldProblem.problem : null;

            return (
              <div key={f.id} className="grid gap-1.5">
                <label htmlFor={`preview-${f.id}`} className="text-[13px] font-semibold text-[#737373]">
                  {f.label.trim() || t("form_field_label_placeholder")}{" "}
                  {f.required && <span className="text-[#d25561]">*</span>}
                </label>

                {f.type === "textarea" ? (
                  <textarea
                    id={`preview-${f.id}`}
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
                      {(f.options ?? []).filter(Boolean).map((opt) => (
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
                    {(f.options ?? []).filter(Boolean).map((opt) => (
                      <div key={opt} className="flex items-center gap-2.5">
                        <RadioGroupItem value={opt} id={`prev-${f.id}-${opt}`} />
                        <label
                          htmlFor={`prev-${f.id}-${opt}`}
                          className="text-sm font-medium text-[#242427] cursor-pointer"
                        >
                          {opt}
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                ) : f.type === "multi_choice" ? (
                  <div className="rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.04)] space-y-2.5">
                    {(f.options ?? []).filter(Boolean).map((opt) => {
                      const arr = Array.isArray(val) ? val : [];
                      const checked = arr.includes(opt);
                      return (
                        <div key={opt} className="flex items-center gap-2.5">
                          <Checkbox
                            id={`prev-${f.id}-${opt}`}
                            checked={checked}
                            onCheckedChange={(c) =>
                              setAnswer(f.id, c ? [...arr, opt] : arr.filter((x) => x !== opt))
                            }
                          />
                          <label
                            htmlFor={`prev-${f.id}-${opt}`}
                            className="text-sm font-medium text-[#242427] cursor-pointer"
                          >
                            {opt}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                ) : f.type === "file" ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-2">
                      <Upload className="h-4 w-4 text-slate-400" />
                      {strVal
                        ? lang === "ar"
                          ? "ملف تجريبي مرفق"
                          : "Sample file attached"
                        : t("upload")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAnswer(f.id, strVal ? "" : "preview_file_sample")}
                      className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      {strVal ? t("remove") : lang === "ar" ? "محاكاة رفع" : "Simulate upload"}
                    </button>
                  </div>
                ) : (
                  <input
                    id={`preview-${f.id}`}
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

          <button
            type="submit"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0864fc] px-4 text-[15px] font-semibold text-white hover:bg-[#0864fc]/90"
          >
            {t("submit")}
          </button>
        </form>
      </div>
    </div>
  );
}
